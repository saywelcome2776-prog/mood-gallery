import { signInAnonymously } from 'firebase/auth';
import { getFirebase } from '../firebase';
import { createFirestoreBackend } from './firestoreStore';
import type { Backend } from './store';

export interface LiveResult {
  backend: Backend | null;
  warning: string | null;
}

function authWarning(code: string): string {
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Firebase 익명 로그인이 꺼져 있어 데모 모드로 실행합니다. Firebase 콘솔 → Authentication → Sign-in method 에서 "익명(Anonymous)"을 사용 설정하면 실제 수업에 쓸 수 있어요.';
    case 'auth/unauthorized-domain':
      return '지금 접속한 주소가 Firebase의 승인된 도메인에 없어 데모 모드로 실행합니다. Authentication → Settings → 승인된 도메인에 이 주소를 추가해 주세요.';
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid':
      return 'Firebase API 키가 올바르지 않아 데모 모드로 실행합니다. src/firebase-config.json 값을 확인해 주세요.';
    case 'auth/network-request-failed':
      return 'Firebase에 연결하지 못해 데모 모드로 실행합니다. 네트워크를 확인해 주세요.';
    default:
      return 'Firebase 인증에 실패해 데모 모드로 실행합니다.';
  }
}

/**
 * 실제 수업용 백엔드를 만듭니다. Firebase 모듈은 이 파일에서만 불러오기 때문에
 * 데모 모드에서는 번들에 포함된 Firebase 코드를 내려받지 않습니다.
 */
export async function createLiveBackend(): Promise<LiveResult> {
  const handles = getFirebase();
  if (!handles) return { backend: null, warning: null };

  try {
    if (!handles.auth.currentUser) {
      await signInAnonymously(handles.auth);
    }
  } catch (error) {
    const code = (error as { code?: string })?.code ?? '';
    return { backend: null, warning: authWarning(code) };
  }

  const backend = createFirestoreBackend();
  if (!backend.uid) {
    return { backend: null, warning: 'Firebase 사용자 인증 정보를 받지 못해 데모 모드로 실행합니다.' };
  }

  return { backend, warning: null };
}
