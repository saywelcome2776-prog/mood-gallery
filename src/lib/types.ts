export type Phase = 'lobby' | 'drawing' | 'gallery' | 'awards';

export type EmojiKey = 'relate' | 'cheer' | 'fire' | 'clap';

export interface EmojiMeta {
  key: EmojiKey;
  char: string;
  label: string;
  hint: string;
}

export const EMOJIS: EmojiMeta[] = [
  { key: 'relate', char: '😂', label: '현실공감', hint: '완전 내 얘기' },
  { key: 'cheer', char: '☕', label: '힘내요', hint: '한 잔의 위로' },
  { key: 'fire', char: '🔥', label: '텐션굿', hint: '오늘 폼 미쳤다' },
  { key: 'clap', char: '👏', label: '찰떡', hint: '제목이 예술' },
];

export type PresetKey = 'brain' | 'lunch' | 'class' | 'custom';

export interface TopicPreset {
  key: PresetKey;
  title: string;
  topic: string;
  hint: string;
  sample: string;
}

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    key: 'brain',
    title: '지금 내 뇌 상태',
    topic: '지금 내 뇌 상태',
    hint: '오늘 이 시간, 내 머릿속을 한 장으로',
    sample: '예: 카페인 수혈 시급',
  },
  {
    key: 'lunch',
    title: '점심 후 텐션',
    topic: '점심 후 텐션',
    hint: '밥 먹고 난 뒤의 나를 솔직하게',
    sample: '예: 졸음과의 사투 중',
  },
  {
    key: 'class',
    title: '오늘 수업 한 컷',
    topic: '오늘 수업 한 컷',
    hint: '오늘 이 자리에서 느낀 한 장면',
    sample: '예: 필기하다가 멍때림',
  },
  {
    key: 'custom',
    title: '직접 정하기',
    topic: '',
    hint: '강사가 주제를 직접 입력',
    sample: '예: 오늘 나에게 필요한 것',
  },
];

export interface Room {
  /** Room document id === 4-digit room code. */
  id: string;
  code: string;
  hostUid: string;
  hostPinHash: string;
  presetKey: PresetKey;
  topic: string;
  timerSeconds: number;
  phase: Phase;
  round: number;
  /** ms epoch */
  createdAt: number;
  updatedAt: number;
  phaseStartedAt: number;
  /** ms epoch, set when the drawing phase starts; null before that */
  timerEndsAt: number | null;
  /** how many award slots are revealed on the projector (0..4) */
  revealStage: number;
}

export interface Participant {
  id: string;
  nickname: string;
  joinedAt: number;
  lastSeenAt: number;
  ownerUid: string;
}

export interface Artwork {
  id: string;
  participantId: string;
  nickname: string;
  caption: string;
  imageData: string;
  createdAt: number;
  updatedAt: number;
  ownerUid: string;
}

export interface Vote {
  /** doc id === voter participant id, so one voter can only ever hold one vote */
  id: string;
  voterId: string;
  voterNickname: string;
  artworkId: string;
  createdAt: number;
  ownerUid: string;
}

export interface Reaction {
  /** `${artworkId}__${emoji}__${participantId}` */
  id: string;
  artworkId: string;
  emoji: EmojiKey;
  participantId: string;
  createdAt: number;
  ownerUid: string;
}

export interface RoomState {
  room: Room | null;
  participants: Participant[];
  artworks: Artwork[];
  votes: Vote[];
  reactions: Reaction[];
  loading: boolean;
  error: string | null;
}

export interface CreateRoomInput {
  code: string;
  hostPinHash: string;
  presetKey: PresetKey;
  topic: string;
  timerSeconds: number;
}

export interface SubmitArtworkInput {
  participantId: string;
  nickname: string;
  caption: string;
  imageData: string;
}

export interface AwardEntry {
  artwork: Artwork;
  votes: number;
  reactions: Record<EmojiKey, number>;
  totalReactions: number;
}

export interface AwardResults {
  ranked: AwardEntry[];
  place: [AwardEntry | null, AwardEntry | null, AwardEntry | null];
  specials: {
    relate: AwardEntry | null;
    naming: AwardEntry | null;
    picasso: AwardEntry | null;
  };
  totalVotes: number;
  totalReactions: number;
  voterCount: number;
}
