import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Crown,
  Globe,
  KeyRound,
  Languages,
  Loader2,
  Mail,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { AVATAR_PRESETS, COUNTRY_OPTIONS, LANGUAGE_OPTIONS } from '../data/seedData';
import { auth, signInWithGooglePopup, signInWithGoogleRedirect, signOutFirebase } from '../firebase';
import {
  claimDeviceSessionInFirestore,
  FetchedUserBundle,
  fetchFirebaseUserBundle,
  resolveFreeYamiUidFromFirestore,
  SyncedUserExtras,
  syncUserToFirestore,
} from '../services/firestoreSync';
import { UserProfile } from '../types';
import {
  applyOfficialGrantsForUser,
  authenticateWithUidAndPassword,
  createNewUidAccount,
  deriveYamiUidFromAuthUid,
  findUidDirectoryAccountByEmail,
  issueFreshLocalDeviceSessionId,
  upsertUidDirectoryAccount,
} from '../utils/storage';
import { calculateVipLevel } from '../utils/vip';
import { AvatarBadge } from './AvatarBadge';

export interface LoginSuccessOptions {
  sessionId?: string;
  claimPromise?: Promise<void>;
  extras?: SyncedUserExtras;
}

interface LoginViewProps {
  onLogin: (user: UserProfile, options?: LoginSuccessOptions) => void;
  logoutNotice?: string | null;
  onAuthBusyChange?: (busy: boolean) => void;
}

const NEW_USER_WELCOME_COINS = 2_000_000;

export interface FirebaseAuthSummary {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  photoURL?: string | null;
}

export async function fetchRemoteBundleSafe(
  authUid: string
): Promise<
  | { status: 'found'; bundle: FetchedUserBundle }
  | { status: 'missing' }
  | { status: 'timeout' }
> {
  try {
    return await Promise.race([
      fetchFirebaseUserBundle(authUid)
        .then((bundle) =>
          bundle ? ({ status: 'found', bundle } as const) : ({ status: 'missing' } as const)
        )
        .catch(() => ({ status: 'timeout' } as const)),
      new Promise<{ status: 'timeout' }>((resolve) =>
        window.setTimeout(() => resolve({ status: 'timeout' }), 8000)
      ),
    ]);
  } catch {
    return { status: 'timeout' };
  }
}

export function buildProfileFromFirebaseUser(
  fbUser: FirebaseAuthSummary,
  overrideUid?: string
): UserProfile {
  const existingLocalByEmail = findUidDirectoryAccountByEmail(fbUser.email || undefined);
  const matchedLocal =
    existingLocalByEmail && (!existingLocalByEmail.authUid || existingLocalByEmail.authUid === fbUser.uid)
      ? existingLocalByEmail
      : undefined;
  const newUid = overrideUid || (matchedLocal ? matchedLocal.uid : deriveYamiUidFromAuthUid(fbUser.uid));

  const totalRecharged = matchedLocal?.totalRecharged ?? 0;
  const vipLevel = calculateVipLevel(totalRecharged, newUid);

  return {
    id: `usr-${newUid}`,
    uid: newUid,
    authUid: fbUser.uid,
    name: fbUser.displayName?.trim() || matchedLocal?.name || `Aurevo ${newUid}`,
    avatar: fbUser.photoURL || matchedLocal?.avatar || 'violet-rose',
    isGuest: false,
    isVip: vipLevel > 0,
    vipLevel,
    totalRecharged,
    charm: matchedLocal?.charm ?? 0,
    email: fbUser.email || matchedLocal?.email,
    coins: matchedLocal ? matchedLocal.coins : NEW_USER_WELCOME_COINS,
    diamonds: matchedLocal ? matchedLocal.diamonds : 0,
    gems: matchedLocal?.gems ?? 0,
    level: matchedLocal?.level ?? 0,
    xp: 0,
    totalSentCoins: 0,
    claimedLevelRewards: [],
    followers: 0,
    following: 0,
    bio: 'AUREVO — The World in One Room.',
    country: 'Global',
    language: 'English',
  };
}

export function LoginView({ onLogin, logoutNotice, onAuthBusyChange }: LoginViewProps) {
  const [activeMode, setActiveMode] = useState<'none' | 'uid' | 'register'>('none');
  const [uidInput, setUidInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmailOrPhone, setRegEmailOrPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regAvatar, setRegAvatar] = useState(AVATAR_PRESETS[0].id);
  const [regLanguage, setRegLanguage] = useState(LANGUAGE_OPTIONS[0].code);
  const [regCountry, setRegCountry] = useState(COUNTRY_OPTIONS[0].code);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogleSignIn = async () => {
    if (googleLoading) return;
    setErrorMsg('');
    setGoogleLoading(true);
    onAuthBusyChange?.(true);
    let redirecting = false;
    try {
      const fbUser = await signInWithGooglePopup();
      const sessionId = issueFreshLocalDeviceSessionId();
      const remoteResult = await fetchRemoteBundleSafe(fbUser.uid);

      if (remoteResult.status === 'found') {
        const { user: existingRemote, extras } = remoteResult.bundle;
        const existingVipLevel = calculateVipLevel(
          existingRemote.totalRecharged ?? 0,
          existingRemote.uid
        );
        const baseMerged: UserProfile = {
          ...existingRemote,
          authUid: fbUser.uid,
          email: fbUser.email || existingRemote.email,
          name: fbUser.displayName || existingRemote.name,
          avatar: fbUser.photoURL || existingRemote.avatar,
          isVip: existingVipLevel > 0,
          vipLevel: existingVipLevel,
          language: existingRemote.language || regLanguage,
          country: existingRemote.country || regCountry,
        };
        const { user: merged, grantTx } = applyOfficialGrantsForUser(
          baseMerged,
          existingRemote.claimedGrants
        );
        const nextExtras: SyncedUserExtras = grantTx
          ? {
              ...extras,
              walletTransactions: [
                grantTx,
                ...(extras.walletTransactions ?? []).filter((tx) => tx.id !== grantTx.id),
              ].slice(0, 30),
            }
          : extras;
        upsertUidDirectoryAccount(merged);
        const claimPromise = syncUserToFirestore(merged, fbUser.uid, {
          activeSessionId: sessionId,
          walletTransactions: grantTx ? nextExtras.walletTransactions : undefined,
        })
          .then((res) => {
            if (res.status === 'skipped') {
              return claimDeviceSessionInFirestore(fbUser.uid, merged.uid, sessionId).catch(() => {});
            }
          })
          .catch(() =>
            claimDeviceSessionInFirestore(fbUser.uid, merged.uid, sessionId).catch(() => {})
          );
        await Promise.race([
          claimPromise,
          new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
        ]);
        onLogin(merged, { sessionId, claimPromise, extras: nextExtras });
        return;
      }

      if (remoteResult.status === 'timeout') {
        setErrorMsg('Slow network connection. Please tap Sign In again.');
        return;
      }

      const seedProfile = buildProfileFromFirebaseUser(fbUser);
      seedProfile.language = regLanguage;
      seedProfile.country = regCountry;
      const resolvedUid = await resolveFreeYamiUidFromFirestore(seedProfile.uid, fbUser.uid);
      const baseFreshProfile =
        resolvedUid === seedProfile.uid
          ? seedProfile
          : {
              ...buildProfileFromFirebaseUser(fbUser, resolvedUid),
              language: regLanguage,
              country: regCountry,
            };
      const { user: freshProfile, grantTx: freshGrantTx } =
        applyOfficialGrantsForUser(baseFreshProfile);
      upsertUidDirectoryAccount(freshProfile);
      const claimPromise = syncUserToFirestore(freshProfile, fbUser.uid, {
        activeSessionId: sessionId,
        walletTransactions: freshGrantTx ? [freshGrantTx] : undefined,
      })
        .then((res) => {
          if (res.status === 'skipped') {
            return claimDeviceSessionInFirestore(fbUser.uid, freshProfile.uid, sessionId).catch(
              () => {}
            );
          }
        })
        .catch(() =>
          claimDeviceSessionInFirestore(fbUser.uid, freshProfile.uid, sessionId).catch(() => {})
        );
      await Promise.race([
        claimPromise,
        new Promise<void>((resolve) => window.setTimeout(resolve, 3500)),
      ]);
      onLogin(freshProfile, {
        sessionId,
        claimPromise,
        extras: freshGrantTx ? { walletTransactions: [freshGrantTx] } : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (
        msg.includes('popup-blocked') ||
        msg.includes('operation-not-supported-in-this-environment')
      ) {
        try {
          redirecting = true;
          await signInWithGoogleRedirect();
          return;
        } catch {
          redirecting = false;
          setErrorMsg('Popup blocked! Please allow popups and tap Google Sign-In again.');
        }
      } else if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
        setErrorMsg('Google Sign-In popup was closed before completing.');
      } else {
        setErrorMsg('Could not sign in with Google. Please try again.');
      }
    } finally {
      if (!redirecting) {
        onAuthBusyChange?.(false);
        setGoogleLoading(false);
      }
    }
  };

  const handleUidLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = authenticateWithUidAndPassword(uidInput, passwordInput);
    if (res.error || !res.user) {
      setErrorMsg(res.error || 'Could not log in.');
      return;
    }
    if (auth.currentUser && res.user.authUid !== auth.currentUser.uid) {
      void signOutFirebase().catch(() => {});
    }
    const { user: grantedUser, grantTx } = applyOfficialGrantsForUser(res.user);
    upsertUidDirectoryAccount(grantedUser);
    setErrorMsg('');
    const sessionId = issueFreshLocalDeviceSessionId();
    onLogin(grantedUser, {
      sessionId,
      extras: grantTx ? { walletTransactions: [grantTx] } : undefined,
    });
  };

  const handleCreateAccountSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = createNewUidAccount({
      name: regName,
      password: regPassword,
      initialCoins: NEW_USER_WELCOME_COINS,
    });
    if (res.error || !res.user) {
      setErrorMsg(res.error || 'Could not create account.');
      return;
    }
    const configuredUser: UserProfile = {
      ...res.user,
      avatar: regAvatar,
      language: regLanguage,
      country: regCountry,
      email: regEmailOrPhone.includes('@') ? regEmailOrPhone.trim() : undefined,
      bio: `${regCountry} · ${regLanguage} · AUREVO Member`,
    };
    const { user: grantedUser, grantTx } = applyOfficialGrantsForUser(configuredUser);
    upsertUidDirectoryAccount(grantedUser);
    setErrorMsg('');
    const sessionId = issueFreshLocalDeviceSessionId();
    onLogin(grantedUser, {
      sessionId,
      extras: grantTx ? { walletTransactions: [grantTx] } : undefined,
    });
  };

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[#09090C] px-4 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-[#F7F4EC]">
      {/* Obsidian & Gold Aura Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#F5CF74]/15 blur-[140px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 right-1/4 h-80 w-80 rounded-full bg-[#B6821E]/18 blur-[130px]"
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md"
      >
        {/* AUREVO Crown Crest Hero */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-400/45 bg-gradient-to-br from-[#231B0E] via-[#131217] to-[#09090C] shadow-[0_0_45px_rgba(245,207,116,0.22)]">
            <Crown className="h-10 w-10 text-[#F5CF74] drop-shadow-[0_4px_16px_rgba(245,207,116,0.45)]" />
          </div>

          <h1 className="aurevo-gold-text font-display text-5xl font-extrabold tracking-tight">
            AUREVO
          </h1>
          <p className="mt-1 font-display text-sm font-bold tracking-[0.14em] text-[#F5CF74] uppercase">
            The World in One Room.
          </p>
          <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-amber-100/65">
            Connect · Party · Belong — 16-Seat Global Voice Rooms, Luxury Gifts &amp; Real Friends.
          </p>
        </div>

        {logoutNotice && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-left text-xs font-medium text-amber-100 shadow-lg backdrop-blur-md">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F5CF74]" />
            <p className="leading-relaxed">{logoutNotice}</p>
          </div>
        )}

        <div className="aurevo-gold-border rounded-3xl bg-[#131217]/95 p-5 shadow-2xl sm:p-6">
          {/* Quick Language Selector Bar */}
          <div className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#0D0C10] px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-200/80">
              <Languages className="h-3.5 w-3.5 text-[#F5CF74]" />
              <span>Language</span>
            </span>
            <select
              aria-label="Select Language"
              value={regLanguage}
              onChange={(e) => setRegLanguage(e.target.value)}
              className="rounded-lg bg-[#191720] px-2.5 py-1 text-xs font-bold text-[#F5CF74] focus:outline-none"
            >
              {LANGUAGE_OPTIONS.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.flag} {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {/* Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="aurevo-gold-btn flex min-h-[48px] w-full items-center justify-center gap-3 rounded-2xl px-5 py-3 text-sm font-extrabold shadow-lg shadow-amber-500/20 transition-transform active:scale-[0.98] disabled:opacity-70"
            >
              {googleLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#09090C]" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>
                {googleLoading
                  ? 'Connecting...'
                  : 'Continue with Google (2,000,000 Coins)'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveMode(activeMode === 'uid' ? 'none' : 'uid');
                  setErrorMsg('');
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-colors ${
                  activeMode === 'uid'
                    ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                    : 'border-white/12 bg-[#1A1822] text-slate-200 hover:border-amber-400/40'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5 text-[#F5CF74]" />
                <span>Sign In (UID)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveMode(activeMode === 'register' ? 'none' : 'register');
                  setErrorMsg('');
                }}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-colors ${
                  activeMode === 'register'
                    ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                    : 'border-white/12 bg-[#1A1822] text-slate-200 hover:border-amber-400/40'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 text-[#F5CF74]" />
                <span>Create Account</span>
              </button>
            </div>

            {errorMsg && activeMode === 'none' && (
              <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-center text-xs font-medium text-rose-300">
                {errorMsg}
              </p>
            )}

            {/* UID / Password Sign In */}
            <AnimatePresence initial={false}>
              {activeMode === 'uid' && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleUidLoginSubmit}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 rounded-2xl border border-amber-400/20 bg-[#0D0C10] p-4">
                    <div>
                      <label
                        htmlFor="login-uid-input"
                        className="mb-1 block text-xs font-medium text-amber-100/80"
                      >
                        User UID
                      </label>
                      <input
                        id="login-uid-input"
                        type="text"
                        value={uidInput}
                        onChange={(e) => setUidInput(e.target.value)}
                        placeholder="Enter your UID (e.g. 6335528)"
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#16141C] px-3.5 font-mono text-sm text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="login-password-input"
                        className="mb-1 block text-xs font-medium text-amber-100/80"
                      >
                        Password
                      </label>
                      <input
                        id="login-password-input"
                        type="password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Enter password"
                        className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#16141C] px-3.5 text-sm text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                    </div>

                    {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

                    <button
                      type="submit"
                      className="aurevo-gold-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-extrabold"
                    >
                      <span>Sign In</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.form>
              )}

              {/* Create Account with Profile Setup + Language + Country */}
              {activeMode === 'register' && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleCreateAccountSubmit}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 rounded-2xl border border-amber-400/20 bg-[#0D0C10] p-4">
                    <div className="flex items-center gap-3">
                      <AvatarBadge
                        name={regName || 'Aurevo'}
                        avatarId={regAvatar}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#F5CF74]">Profile Setup</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {AVATAR_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => setRegAvatar(preset.id)}
                              title={preset.label}
                              className={`h-6 w-6 rounded-full bg-gradient-to-tr ${preset.gradient} transition ${
                                regAvatar === preset.id
                                  ? 'ring-2 ring-[#F5CF74] ring-offset-2 ring-offset-[#0D0C10]'
                                  : 'opacity-70 hover:opacity-100'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-amber-100/80">
                        Choose a Username
                      </label>
                      <input
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="e.g. DreamStar"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#16141C] px-3.5 text-sm text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-amber-100/80">
                          Email or Phone (opt)
                        </label>
                        <input
                          type="text"
                          value={regEmailOrPhone}
                          onChange={(e) => setRegEmailOrPhone(e.target.value)}
                          placeholder="Email / Phone"
                          className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#16141C] px-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-amber-100/80">
                          Country
                        </label>
                        <div className="relative">
                          <Globe className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F5CF74]" />
                          <select
                            value={regCountry}
                            onChange={(e) => setRegCountry(e.target.value)}
                            className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#16141C] pl-8 pr-2 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                          >
                            {COUNTRY_OPTIONS.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.flag} {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-amber-100/80">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 3 characters"
                        className="min-h-[42px] w-full rounded-xl border border-white/15 bg-[#16141C] px-3.5 text-sm text-white focus:border-[#F5CF74] focus:outline-none"
                      />
                    </div>

                    {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}

                    <button
                      type="submit"
                      className="aurevo-gold-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-extrabold"
                    >
                      <span>Create &amp; Enter AUREVO</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>

      {googleLoading && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090C]/85 backdrop-blur-md"
        >
          <div className="aurevo-gold-border flex flex-col items-center gap-3 rounded-3xl bg-[#131217]/95 px-8 py-6 shadow-2xl">
            <Loader2 className="h-9 w-9 animate-spin text-[#F5CF74]" />
            <p className="font-display text-sm font-bold tracking-wide text-[#F5CF74]">
              Entering AUREVO...
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
