import type {
  Artwork,
  CreateRoomInput,
  EmojiKey,
  Participant,
  Reaction,
  Room,
  SubmitArtworkInput,
  Vote,
} from '../types';

export type BackendMode = 'live' | 'demo';

export type Unsubscribe = () => void;

export type RoomPatch = Partial<
  Pick<
    Room,
    | 'phase'
    | 'timerSeconds'
    | 'timerEndsAt'
    | 'phaseStartedAt'
    | 'topic'
    | 'presetKey'
    | 'revealStage'
    | 'round'
  >
>;

export interface RoundOptions {
  presetKey: Room['presetKey'];
  topic: string;
  timerSeconds: number;
}

/**
 * 두 가지 구현이 같은 인터페이스를 씁니다.
 *  - firestoreStore: 실제 수업용 (Firestore 실시간 동기화)
 *  - demoStore: Firebase 설정 전에도 화면을 그대로 써 볼 수 있는 로컬 모드
 */
export interface Backend {
  mode: BackendMode;
  /** 이 브라우저(탭)의 인증 주체. 호스트 권한 확인에 사용합니다. */
  uid: string;

  createRoom(input: CreateRoomInput): Promise<void>;
  roomExists(roomId: string): Promise<boolean>;
  getRoom(roomId: string): Promise<Room | null>;

  subscribeRoom(roomId: string, cb: (room: Room | null) => void, onError?: (e: Error) => void): Unsubscribe;
  subscribeParticipants(roomId: string, cb: (items: Participant[]) => void, onError?: (e: Error) => void): Unsubscribe;
  subscribeArtworks(roomId: string, cb: (items: Artwork[]) => void, onError?: (e: Error) => void): Unsubscribe;
  subscribeVotes(roomId: string, cb: (items: Vote[]) => void, onError?: (e: Error) => void): Unsubscribe;
  subscribeReactions(roomId: string, cb: (items: Reaction[]) => void, onError?: (e: Error) => void): Unsubscribe;

  joinRoom(roomId: string, participantId: string, nickname: string): Promise<void>;
  leaveRoom(roomId: string, participantId: string): Promise<void>;
  updateRoom(roomId: string, patch: RoomPatch): Promise<void>;

  submitArtwork(roomId: string, input: SubmitArtworkInput): Promise<void>;
  withdrawArtwork(roomId: string, participantId: string): Promise<void>;

  castVote(roomId: string, voterId: string, voterNickname: string, artworkId: string): Promise<void>;
  toggleReaction(roomId: string, artworkId: string, emoji: EmojiKey, participantId: string): Promise<boolean>;

  /** 그림·투표·반응만 지우고 같은 참여자로 다음 라운드를 준비합니다. */
  resetRound(roomId: string, round: number, options: RoundOptions): Promise<void>;
  /** 방 문서까지 완전히 지웁니다 (수업 종료). */
  clearRoom(roomId: string): Promise<void>;
}
