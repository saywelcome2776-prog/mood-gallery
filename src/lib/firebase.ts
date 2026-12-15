import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { getAuth, type Auth } from 'firebase/auth';
import { firebaseConfig, isFirebaseConfigured } from './config';

export interface FirebaseHandles {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth;
}

let handles: FirebaseHandles | null = null;

/** Firebase 앱/파이어스토어/인증을 한 번만 초기화합니다. 설정이 없으면 null. */
export function getFirebase(): FirebaseHandles | null {
  if (!isFirebaseConfigured) return null;
  if (handles) return handles;
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
  const auth = getAuth(app);
  handles = { app, db, auth };
  return handles;
}
