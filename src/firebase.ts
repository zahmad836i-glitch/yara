import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromCache,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseDatabaseId = firebaseConfig.firestoreDatabaseId || '(default)';

export function getConfiguredRtdbUrl(): string | null {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? String(import.meta.env.VITE_FIREBASE_DATABASE_URL || '').trim()
      : '';
  const cfgUrl = String(
    (firebaseConfig as { databaseURL?: string }).databaseURL || ''
  ).trim();
  const candidate = envUrl || cfgUrl;
  return candidate.startsWith('https://') ? candidate : null;
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!auth.currentUser) return null;
  try {
    return await auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

function createResilientFirestore(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
void setPersistence(auth, browserLocalPersistence).catch(() => {});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Automatically wake Firestore network whenever the browser regains connectivity
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function isNetworkOfflineError(error: unknown): boolean {
  if (!isBrowserOnline()) return true;
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'network-request-failed' ||
    msg.includes('client is offline') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('timeout') ||
    msg.includes('unavailable')
  );
}

export function isTransientNetworkError(error: unknown): boolean {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'resource-exhausted' ||
    code === 'aborted' ||
    code === 'network-request-failed' ||
    msg.includes('client is offline') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('deadline') ||
    !isBrowserOnline()
  );
}

export function hasVerifiedActiveAuth(expectedAuthUid?: string): boolean {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return false;
  if (expectedAuthUid && current.uid !== expectedAuthUid) return false;
  return true;
}

export async function withFirestoreRetry<T>(
  task: () => Promise<T>,
  options: { maxAttempts?: number; baseDelayMs?: number; shouldContinue?: () => boolean } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 4;
  const baseDelayMs = options.baseDelayMs ?? 350;
  let lastErr: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (options.shouldContinue && !options.shouldContinue()) {
      throw new Error('firestore-write-aborted-auth-changed');
    }
    try {
      return await task();
    } catch (err) {
      lastErr = err;
      if (options.shouldContinue && !options.shouldContinue()) {
        throw err;
      }
      if (!isTransientNetworkError(err) || attempt === maxAttempts - 1) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 140);
      const waitMs = Math.min(4000, baseDelayMs * Math.pow(2, attempt) + jitter);
      await new Promise((resolve) => window.setTimeout(resolve, waitMs));
    }
  }
  throw lastErr;
}

export async function measureFirebasePingMs(): Promise<{ pingMs: number; isOnline: boolean }> {
  if (!isBrowserOnline()) {
    return { pingMs: 999, isOnline: false };
  }
  const start = performance.now();
  try {
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 7000)),
    ]);
    const elapsed = Math.max(18, Math.round(performance.now() - start));
    return { pingMs: elapsed, isOnline: true };
  } catch (err) {
    const elapsed = Math.round(performance.now() - start);
    if (isNetworkOfflineError(err)) {
      return { pingMs: Math.max(450, elapsed), isOnline: false };
    }
    // Permission error or server rejection still means server responded!
    return { pingMs: Math.max(24, elapsed), isOnline: true };
  }
}

export async function getDocResilient(ref: ReturnType<typeof doc>) {
  try {
    return await withFirestoreRetry(() => getDocFromServer(ref), { maxAttempts: 2, baseDelayMs: 250 });
  } catch {
    return await getDocFromCache(ref);
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      new Promise((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 5000)),
    ]);
    return true;
  } catch (error) {
    if (isTransientNetworkError(error)) {
      console.warn('Firestore operating in offline/low-network cache mode.');
      return typeof navigator === 'undefined' ? true : navigator.onLine;
    }
    return true;
  }
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signInWithGoogleRedirect(): Promise<never> {
  await setPersistence(auth, browserLocalPersistence).catch(() => {});
  return signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<FirebaseUser | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch (err) {
    console.warn('Google redirect result warning:', err);
    return null;
  }
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await firebaseSignOut(auth);
  }
}
