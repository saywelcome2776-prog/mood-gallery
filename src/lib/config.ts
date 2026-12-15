/**
 * Firebase 설정을 세 가지 경로에서 읽어 옵니다 (위에 있는 것이 우선):
 *   1. 환경변수  VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, ...
 *   2. 파일      src/firebase-config.json  (src/firebase-config.example.json 을 복사해서 사용)
 *   3. 없음      → 로컬 데모 모드로 실행
 */

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

type RawConfig = Record<string, unknown>;

const jsonModules = import.meta.glob<{ default: RawConfig }>('../firebase-config.json', { eager: true });

const fileConfig: RawConfig = Object.values(jsonModules)[0]?.default ?? {};

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

function pick(...values: Array<string | undefined>): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  }
  return '';
}

function fromFile(key: string): string {
  const value = fileConfig[key];
  return typeof value === 'string' ? value.trim() : '';
}

export const firebaseConfig: FirebaseConfig = {
  apiKey: pick(env.VITE_FIREBASE_API_KEY, fromFile('apiKey')),
  authDomain: pick(env.VITE_FIREBASE_AUTH_DOMAIN, fromFile('authDomain')),
  projectId: pick(env.VITE_FIREBASE_PROJECT_ID, fromFile('projectId')),
  storageBucket: pick(env.VITE_FIREBASE_STORAGE_BUCKET, fromFile('storageBucket')),
  messagingSenderId: pick(env.VITE_FIREBASE_MESSAGING_SENDER_ID, fromFile('messagingSenderId')),
  appId: pick(env.VITE_FIREBASE_APP_ID, fromFile('appId')),
  firestoreDatabaseId: pick(env.VITE_FIREBASE_DATABASE_ID, fromFile('firestoreDatabaseId')),
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

/** 데모(로컬) 모드에서 이미지를 얼마나 줄여 저장할지 */
export const DEMO_IMAGE_MAX_SIZE = 640;
export const DEMO_IMAGE_QUALITY = 0.62;
export const LIVE_IMAGE_MAX_SIZE = 1000;
export const LIVE_IMAGE_QUALITY = 0.74;
