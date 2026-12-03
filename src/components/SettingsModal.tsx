import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  Flag,
  Globe,
  HelpCircle,
  Info,
  KeyRound,
  Lock,
  Shield,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { FormEvent, useState } from 'react';
import { COUNTRY_OPTIONS, LANGUAGE_OPTIONS } from '../data/seedData';
import { UserProfile } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  user: UserProfile;
  onClose: () => void;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onOpenSecurityPasswords: () => void;
  onSubmitReport: (payload: {
    targetType: 'user' | 'room';
    targetId: string;
    targetName: string;
    reason: string;
  }) => void;
  onUnblockUid: (targetUid: string) => void;
  onDeleteAccount: () => Promise<void> | void;
}

type SettingsSection =
  | 'menu'
  | 'account'
  | 'privacy'
  | 'notifications'
  | 'language'
  | 'help'
  | 'about'
  | 'report'
  | 'delete';

export function SettingsModal({
  isOpen,
  user,
  onClose,
  onUpdateProfile,
  onOpenSecurityPasswords,
  onSubmitReport,
  onUnblockUid,
  onDeleteAccount,
}: SettingsModalProps) {
  const [section, setSection] = useState<SettingsSection>('menu');
  const [reportTargetId, setReportTargetId] = useState('');
  const [reportType, setReportType] = useState<'user' | 'room'>('user');
  const [reportReason, setReportReason] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [feedback, setFeedback] = useState('');

  const privacy = user.privacySettings ?? {
    allowStrangerDms: true,
    showOnlineStatus: true,
    showRoomActivity: true,
  };
  const notifications = user.notificationSettings ?? {
    roomInvites: true,
    giftsAndCoins: true,
    friendRequests: true,
    globalEvents: true,
  };
  const blockedUids = user.blockedUids ?? [];

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reportTargetId.trim() || !reportReason.trim()) return;
    onSubmitReport({
      targetType: reportType,
      targetId: reportTargetId.trim(),
      targetName: reportTargetId.trim(),
      reason: reportReason.trim(),
    });
    setReportTargetId('');
    setReportReason('');
    setFeedback('Report submitted to AUREVO Safety & Moderation team.');
    window.setTimeout(() => setFeedback(''), 3200);
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    await onDeleteAccount();
    onClose();
  };

  const renderHeaderTitle = () => {
    switch (section) {
      case 'account':
        return 'Account & Security';
      case 'privacy':
        return 'Privacy & Blocked Users';
      case 'notifications':
        return 'Notifications';
      case 'language':
        return 'Language & Country';
      case 'help':
        return 'Help & Support';
      case 'about':
        return 'About AUREVO';
      case 'report':
        return 'Report User or Room';
      case 'delete':
        return 'Delete Account';
      default:
        return 'Settings';
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-elevated flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[#F7F4EC] shadow-2xl sm:rounded-3xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-amber-400/15 pb-3">
              <div className="flex items-center gap-2">
                {section !== 'menu' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSection('menu');
                      setFeedback('');
                    }}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-white/10"
                  >
                    Back
                  </button>
                )}
                <h2 className="font-display text-lg font-extrabold text-white">
                  {renderHeaderTitle()}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {feedback && (
              <div className="mb-3 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
                {feedback}
              </div>
            )}

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
              {section === 'menu' && (
                <>
                  {[
                    { id: 'account' as const, label: 'Account', sub: `UID ${user.uid}`, icon: Shield },
                    { id: 'privacy' as const, label: 'Privacy', sub: `${blockedUids.length} blocked`, icon: Lock },
                    { id: 'notifications' as const, label: 'Notifications', sub: 'Invites, Gifts, Events', icon: Bell },
                    {
                      id: 'language' as const,
                      label: 'Language',
                      sub: `${user.language || 'English'} · ${user.country || 'Global'}`,
                      icon: Globe,
                    },
                    { id: 'help' as const, label: 'Help & Support', sub: 'Safety & Coin Transfers', icon: HelpCircle },
                    { id: 'about' as const, label: 'About', sub: 'AUREVO — The World in One Room.', icon: Info },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSection(item.id)}
                        className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-[#131217] px-4 py-3 text-left transition hover:border-amber-400/45"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10 text-[#F5CF74]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-sm font-bold text-white">{item.label}</p>
                            <p className="text-[11px] text-stone-400">{item.sub}</p>
                          </div>
                        </div>
                        <ChevronRight className="h-4 w-4 text-stone-500" />
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setSection('report')}
                    className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-[#131217] px-4 py-3 text-left transition hover:border-amber-400/45"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-400/30 bg-orange-500/10 text-orange-300">
                        <Flag className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-white">Report User or Room</p>
                        <p className="text-[11px] text-stone-400">Moderation &amp; abuse protection</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-stone-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSection('delete')}
                    className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-950/20 px-4 py-3 text-left transition hover:border-rose-400/50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
                        <Trash2 className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-rose-200">Delete Account</p>
                        <p className="text-[11px] text-rose-300/70">Permanently erase account &amp; data</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-rose-300/70" />
                  </button>
                </>
              )}

              {section === 'account' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-amber-400/20 bg-[#131217] p-4 text-xs">
                    <p className="text-stone-400">Account Name</p>
                    <p className="mt-0.5 font-display text-base font-bold text-white">{user.name}</p>
                    <p className="mt-2 text-stone-400">Unique AUREVO UID</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#F5CF74]">{user.uid}</p>
                    {user.email && (
                      <>
                        <p className="mt-2 text-stone-400">Linked Email</p>
                        <p className="mt-0.5 text-stone-200">{user.email}</p>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSecurityPasswords();
                    }}
                    className="aurevo-gold-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-extrabold"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Manage Account &amp; Wallet Passwords</span>
                  </button>
                </div>
              )}

              {section === 'privacy' && (
                <div className="space-y-3">
                  {[
                    {
                      key: 'allowStrangerDms' as const,
                      label: 'Allow Direct Messages from Non-Friends',
                    },
                    {
                      key: 'showOnlineStatus' as const,
                      label: 'Show Online Presence Indicator',
                    },
                    {
                      key: 'showRoomActivity' as const,
                      label: 'Show Current Party Room to Friends',
                    },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-[#131217] px-4 py-3"
                    >
                      <span className="text-xs font-semibold text-white">{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={privacy[opt.key]}
                        onChange={(e) =>
                          onUpdateProfile({
                            privacySettings: {
                              ...privacy,
                              [opt.key]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 accent-[#D4A037]"
                      />
                    </label>
                  ))}

                  <div className="rounded-2xl border border-white/10 bg-[#131217] p-3.5">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-200">
                      <UserX className="h-4 w-4 text-rose-300" />
                      <span>Blocked Users ({blockedUids.length})</span>
                    </p>
                    {blockedUids.length === 0 ? (
                      <p className="text-[11px] text-stone-400">No blocked UIDs.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {blockedUids.map((uid) => (
                          <div
                            key={uid}
                            className="flex items-center justify-between rounded-xl bg-black/40 px-3 py-2 text-xs"
                          >
                            <span className="font-mono text-stone-200">UID {uid}</span>
                            <button
                              type="button"
                              onClick={() => onUnblockUid(uid)}
                              className="rounded-lg border border-amber-400/35 px-2.5 py-1 text-[11px] font-bold text-[#F5CF74]"
                            >
                              Unblock
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {section === 'notifications' && (
                <div className="space-y-2.5">
                  {[
                    { key: 'roomInvites' as const, label: 'Stage & Room Invitations' },
                    { key: 'giftsAndCoins' as const, label: 'Gifts, Coins & Transfers' },
                    { key: 'friendRequests' as const, label: 'Friend Requests & DMs' },
                    { key: 'globalEvents' as const, label: 'Global Events & VIP Alerts' },
                  ].map((opt) => (
                    <label
                      key={opt.key}
                      className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-amber-400/15 bg-[#131217] px-4 py-3"
                    >
                      <span className="text-xs font-semibold text-white">{opt.label}</span>
                      <input
                        type="checkbox"
                        checked={notifications[opt.key]}
                        onChange={(e) =>
                          onUpdateProfile({
                            notificationSettings: {
                              ...notifications,
                              [opt.key]: e.target.checked,
                            },
                          })
                        }
                        className="h-4 w-4 accent-[#D4A037]"
                      />
                    </label>
                  ))}
                </div>
              )}

              {section === 'language' && (
                <div className="space-y-4">
                  <div>
                    <p className="mb-2 text-xs font-bold text-amber-200">Select Language</p>
                    <div className="space-y-1.5">
                      {LANGUAGE_OPTIONS.map((lang) => {
                        const selected = (user.language || 'English') === lang.code;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => {
                              onUpdateProfile({ language: lang.code });
                              setFeedback(`Language set to ${lang.nativeLabel}`);
                            }}
                            className={`flex min-h-[46px] w-full items-center justify-between rounded-xl border px-3.5 text-xs font-bold ${
                              selected
                                ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                                : 'border-white/10 bg-[#131217] text-stone-200'
                            }`}
                          >
                            <span>
                              {lang.flag} {lang.nativeLabel}
                            </span>
                            {selected && <span>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <p className="mb-2 text-xs font-bold text-amber-200">Country Region</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {COUNTRY_OPTIONS.map((c) => {
                        const selected = (user.country || 'Global') === c.code;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              onUpdateProfile({ country: c.code });
                              setFeedback(`Country set to ${c.label}`);
                            }}
                            className={`min-h-[42px] rounded-xl border px-3 text-left text-xs font-bold ${
                              selected
                                ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                                : 'border-white/10 bg-[#131217] text-stone-300'
                            }`}
                          >
                            {c.flag} {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {section === 'help' && (
                <div className="space-y-3 rounded-2xl border border-amber-400/20 bg-[#131217] p-4 text-xs leading-relaxed text-stone-300">
                  <p className="font-bold text-[#F5CF74]">AUREVO Support &amp; Coin Safety</p>
                  <p>• Always double-check the recipient UID before confirming Coin Seller transfers.</p>
                  <p>• Official ID 6335528 &amp; verified Coin Sellers can send direct Coins or Diamonds.</p>
                  <p>• Enable Wallet Lock Password in Security settings for an extra confirmation step.</p>
                  <p>• In 16-Seat rooms, tap Raise Hand to request a stage invite from the Host or Moderators.</p>
                </div>
              )}

              {section === 'about' && (
                <div className="space-y-2 rounded-2xl border border-amber-400/25 bg-[#131217] p-5 text-center">
                  <p className="aurevo-gold-text font-display text-2xl font-black tracking-wide">
                    AUREVO
                  </p>
                  <p className="text-xs font-semibold text-amber-200/80">
                    The World in One Room.
                  </p>
                  <p className="pt-2 text-xs text-stone-400">
                    Global 16-seat real-time Agora voice rooms, VIP tiers, virtual gifts, families, and private messaging.
                  </p>
                </div>
              )}

              {section === 'report' && (
                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {(['user', 'room'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setReportType(t)}
                        className={`min-h-[40px] rounded-xl border text-xs font-bold capitalize ${
                          reportType === t
                            ? 'border-[#F5CF74] bg-amber-400/15 text-[#F5CF74]'
                            : 'border-white/10 bg-[#131217] text-stone-300'
                        }`}
                      >
                        Report {t}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reportTargetId}
                    onChange={(e) => setReportTargetId(e.target.value)}
                    placeholder={reportType === 'user' ? 'User UID to report' : 'Room Name or ID'}
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-[#131217] px-3.5 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Describe the violation or issue..."
                    className="w-full rounded-xl border border-white/15 bg-[#131217] p-3 text-xs text-white focus:border-[#F5CF74] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="aurevo-gold-btn min-h-[46px] w-full rounded-2xl text-xs font-extrabold"
                  >
                    Submit Report
                  </button>
                </form>
              )}

              {section === 'delete' && (
                <div className="space-y-3 rounded-2xl border border-rose-500/35 bg-rose-950/25 p-4">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                    <div>
                      <p className="font-display text-sm font-extrabold text-rose-200">
                        Permanent Account Deletion
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-rose-200/80">
                        Deleting your account removes your cloud profile, public UID record, and local wallet session. Type{' '}
                        <span className="font-mono font-bold text-white">DELETE</span> below to confirm.
                      </p>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    className="min-h-[44px] w-full rounded-xl border border-rose-400/35 bg-black/50 px-3.5 font-mono text-xs text-white focus:border-rose-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                    onClick={handleConfirmDelete}
                    className="min-h-[46px] w-full rounded-2xl bg-rose-600 text-xs font-extrabold text-white transition disabled:opacity-40"
                  >
                    Permanently Delete Account
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
