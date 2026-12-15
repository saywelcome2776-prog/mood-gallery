import { isFirebaseConfigured } from '../config';
import { createDemoBackend } from './demoStore';
import type { Backend, BackendMode } from './store';

export interface BackendInfo {
  backend: Backend;
  mode: BackendMode;
  /** null 이면 문제 없음 */
  warning: string | null;
  /** Firebase 설정이 채워져 있는지 (실제 연결 성공 여부와는 다름) */
  configured: boolean;
}

function info(backend: Backend, warning: string | null, configured: boolean): BackendInfo {
  return { backend, mode: backend.mode, warning, configured };
}

let cached: Promise<BackendInfo> | null = null;

export function loadBackend(): Promise<BackendInfo> {
  if (!cached) cached = init();
  return cached;
}

async function init(): Promise<BackendInfo> {
  if (!isFirebaseConfigured) {
    return info(createDemoBackend(), null, false);
  }

  try {
    // Firebase 코드는 실제 연결이 설정된 경우에만 동적으로 불러옵니다.
    const live = await import('./live');
    const result = await live.createLiveBackend();
    if (result.backend) return info(result.backend, result.warning, true);
    return info(createDemoBackend(), result.warning, true);
  } catch (error) {
    console.warn('Firebase 초기화 실패', error);
    return info(createDemoBackend(), 'Firebase를 불러오지 못해 데모 모드로 실행합니다.', true);
  }
}

export type { Backend };
