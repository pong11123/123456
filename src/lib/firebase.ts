import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const firebaseMeta = firebaseConfig;
export const AUTHORIZED_OWNER_EMAIL = 'pong088078@gmail.com';

export function isAuthorizedOwnerEmail(email?: string | null, emailVerified?: boolean): boolean {
  if (!email || !emailVerified) return false;
  return email.trim().toLowerCase() === AUTHORIZED_OWNER_EMAIL;
}

googleProvider.setCustomParameters({ prompt: 'select_account' });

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const message = error instanceof Error ? error.message : String(error);
  const safeInfo = {
    error: message,
    operationType,
    path: path ? path.split('/').slice(0, 2).join('/') : null,
  };
  throw new Error(JSON.stringify(safeInfo));
}

export function formatAuthError(err: unknown): string | null {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err);

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    msg.includes('popup-closed-by-user')
  ) {
    return null;
  }

  const host =
    typeof window !== 'undefined' ? window.location.hostname : '';

  if (code === 'auth/unauthorized-domain') {
    return `โดเมน "${host}" ยังไม่ได้รับอนุญาตใน Firebase Auth กรุณาเพิ่ม "${host}" ใน Firebase Console → Authentication → Settings → Authorized domains`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Console → Authentication → Sign-in method';
  }
  if (code === 'auth/network-request-failed') {
    return 'เชื่อมต่อเซิร์ฟเวอร์ Google ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง';
  }
  if (code === 'auth/popup-blocked') {
    return 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน กรุณาอนุญาตป๊อปอัปหรือเปิดลิงก์ใน Chrome';
  }
  return `ไม่สามารถเข้าสู่ระบบด้วย Google ได้ (${code || 'unknown'}) กรุณาลองใหม่อีกครั้ง`;
}

export async function consumeRedirectSignIn() {
  return getRedirectResult(auth);
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser() {
  return signOut(auth);
}
