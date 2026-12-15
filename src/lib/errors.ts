/** Firestore 오류를 강사가 바로 이해할 수 있는 한국어 문장으로 바꿉니다. */
export function explainFirestoreError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'permission-denied':
      return 'Firestore 규칙에서 이 작업이 막혔습니다. firestore.rules 를 붙여넣었는지, 익명 로그인이 켜져 있는지 확인해 주세요.';
    case 'unauthenticated':
      return 'Firebase 로그인이 풀렸습니다. 페이지를 새로 고쳐 주세요.';
    case 'unavailable':
      return '네트워크가 잠시 끊겼어요. 연결을 확인하고 다시 시도해 주세요.';
    case 'not-found':
      return '방을 찾을 수 없습니다. 방이 종료되었을 수 있어요.';
    case 'resource-exhausted':
      return 'Firestore 무료 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.';
    case 'failed-precondition':
      return 'Firestore 인덱스를 만드는 중이에요. 1분 뒤 다시 시도해 주세요.';
    default: {
      const message = (error as Error)?.message;
      if (message && message.length < 140) return message;
      return '알 수 없는 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';
    }
  }
}
