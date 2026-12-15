import type { Artwork, CreateRoomInput, EmojiKey, Participant, Reaction, Room, SubmitArtworkInput, Vote } from '../types';
import { makeId } from '../utils';
import type { Backend, RoomPatch, RoundOptions, Unsubscribe } from './store';

/**
 * Firebase 설정 없이도 화면 전체를 그대로 써 볼 수 있는 로컬 백엔드.
 * 같은 브라우저의 다른 탭(예: 강사 무대 탭 + 참여자 탭)과 localStorage 로 동기화됩니다.
 */

const PREFIX = 'mg:v1';

type Kind = 'room' | 'participants' | 'artworks' | 'votes' | 'reactions';

const KIND_KEY: Record<Kind, string> = {
  room: 'room',
  participants: 'part',
  artworks: 'art',
  votes: 'vote',
  reactions: 'react',
};

const keyOf = (kind: Kind, roomId: string) => `${PREFIX}:${KIND_KEY[kind]}:${roomId}`;

const memoryFallback = new Map<string, string>();

function readRaw(key: string): string | null {
  const fallback = memoryFallback.get(key);
  if (fallback !== undefined) return fallback;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    memoryFallback.delete(key);
  } catch {
    // 저장 공간이 꽉 찼을 때(데모 한정) 메모리로만 유지합니다.
    memoryFallback.set(key, value);
  }
}

function readJson<T>(key: string, fallback: T): T {
  const raw = readRaw(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type Listener = { key: string; cb: (value: unknown) => void };
const listeners = new Set<Listener>();

function emit(key: string) {
  const value = readJson<unknown>(key, null);
  listeners.forEach((listener) => {
    if (listener.key === key) listener.cb(value);
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key && event.key.startsWith(PREFIX)) emit(event.key);
  });
}

function subscribe(key: string, cb: (value: unknown) => void): Unsubscribe {
  const listener: Listener = { key, cb };
  listeners.add(listener);
  cb(readJson<unknown>(key, null));
  return () => {
    listeners.delete(listener);
  };
}

function demoUid(): string {
  const key = `${PREFIX}:uid`;
  const existing = readRaw(key);
  if (existing) return existing;
  const uid = `demo_${makeId(10)}`;
  writeRaw(key, uid);
  return uid;
}

export function createDemoBackend(): Backend {
  const uid = demoUid();

  return {
    mode: 'demo',
    uid,

    async createRoom(input: CreateRoomInput) {
      const room: Room = {
        id: input.code,
        code: input.code,
        hostUid: uid,
        hostPinHash: input.hostPinHash,
        presetKey: input.presetKey,
        topic: input.topic,
        timerSeconds: input.timerSeconds,
        phase: 'lobby',
        round: 1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        phaseStartedAt: Date.now(),
        timerEndsAt: null,
        revealStage: 0,
      };
      writeRaw(keyOf('room', input.code), JSON.stringify(room));
      writeRaw(keyOf('participants', input.code), JSON.stringify([]));
      writeRaw(keyOf('artworks', input.code), JSON.stringify([]));
      writeRaw(keyOf('votes', input.code), JSON.stringify([]));
      writeRaw(keyOf('reactions', input.code), JSON.stringify([]));
      emit(keyOf('room', input.code));
    },

    async roomExists(roomId: string) {
      const room = readJson<Room | null>(keyOf('room', roomId), null);
      if (!room) return false;
      return Date.now() - room.createdAt < 6 * 60 * 60 * 1000;
    },

    async getRoom(roomId: string) {
      return readJson<Room | null>(keyOf('room', roomId), null);
    },

    subscribeRoom(roomId, cb) {
      return subscribe(keyOf('room', roomId), (value) => cb((value as Room | null) ?? null));
    },

    subscribeParticipants(roomId, cb) {
      return subscribe(keyOf('participants', roomId), (value) =>
        cb(((value as Participant[]) ?? []).slice().sort((a, b) => a.joinedAt - b.joinedAt)),
      );
    },

    subscribeArtworks(roomId, cb) {
      return subscribe(keyOf('artworks', roomId), (value) =>
        cb(((value as Artwork[]) ?? []).slice().sort((a, b) => a.createdAt - b.createdAt)),
      );
    },

    subscribeVotes(roomId, cb) {
      return subscribe(keyOf('votes', roomId), (value) => cb((value as Vote[]) ?? []));
    },

    subscribeReactions(roomId, cb) {
      return subscribe(keyOf('reactions', roomId), (value) => cb((value as Reaction[]) ?? []));
    },

    async joinRoom(roomId, participantId, nickname) {
      const key = keyOf('participants', roomId);
      const list = readJson<Participant[]>(key, []);
      const existing = list.find((p) => p.id === participantId);
      const next: Participant = {
        id: participantId,
        nickname,
        joinedAt: existing?.joinedAt ?? Date.now(),
        lastSeenAt: Date.now(),
        ownerUid: uid,
      };
      writeRaw(key, JSON.stringify([...list.filter((p) => p.id !== participantId), next]));
      emit(key);
    },

    async updateRoom(roomId, patch: RoomPatch) {
      const key = keyOf('room', roomId);
      const room = readJson<Room | null>(key, null);
      if (!room) return;
      const next: Room = { ...room, ...patch, updatedAt: Date.now() };
      writeRaw(key, JSON.stringify(next));
      emit(key);
    },

    async leaveRoom(roomId, participantId) {
      const key = keyOf('participants', roomId);
      const list = readJson<Participant[]>(key, []);
      writeRaw(key, JSON.stringify(list.filter((p) => p.id !== participantId)));
      emit(key);
    },

    async submitArtwork(roomId, input: SubmitArtworkInput) {
      const key = keyOf('artworks', roomId);
      const list = readJson<Artwork[]>(key, []);
      const existing = list.find((a) => a.participantId === input.participantId);
      const artwork: Artwork = {
        id: input.participantId,
        participantId: input.participantId,
        nickname: input.nickname,
        caption: input.caption,
        imageData: input.imageData,
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
        ownerUid: uid,
      };
      writeRaw(key, JSON.stringify([...list.filter((a) => a.participantId !== input.participantId), artwork]));
      emit(key);
    },

    async withdrawArtwork(roomId, participantId) {
      const key = keyOf('artworks', roomId);
      const list = readJson<Artwork[]>(key, []);
      writeRaw(key, JSON.stringify(list.filter((a) => a.participantId !== participantId)));
      emit(key);
    },

    async castVote(roomId, voterId, voterNickname, artworkId) {
      const key = keyOf('votes', roomId);
      const list = readJson<Vote[]>(key, []);
      const vote: Vote = {
        id: voterId,
        voterId,
        voterNickname,
        artworkId,
        createdAt: Date.now(),
        ownerUid: uid,
      };
      writeRaw(key, JSON.stringify([...list.filter((v) => v.voterId !== voterId), vote]));
      emit(key);
    },

    async toggleReaction(roomId, artworkId, emoji: EmojiKey, participantId: string) {
      const key = keyOf('reactions', roomId);
      const list = readJson<Reaction[]>(key, []);
      const id = `${artworkId}__${emoji}__${participantId}`;
      const exists = list.some((r) => r.id === id);
      if (exists) {
        writeRaw(key, JSON.stringify(list.filter((r) => r.id !== id)));
        emit(key);
        return false;
      }
      const reaction: Reaction = {
        id,
        artworkId,
        emoji,
        participantId,
        createdAt: Date.now(),
        ownerUid: uid,
      };
      writeRaw(key, JSON.stringify([...list, reaction]));
      emit(key);
      return true;
    },

    async resetRound(roomId, round: number, options: RoundOptions) {
      const roomKey = keyOf('room', roomId);
      const room = readJson<Room | null>(roomKey, null);
      if (room) {
        const next: Room = {
          ...room,
          phase: 'lobby',
          round,
          presetKey: options.presetKey,
          topic: options.topic,
          timerSeconds: options.timerSeconds,
          timerEndsAt: null,
          revealStage: 0,
          phaseStartedAt: Date.now(),
          updatedAt: Date.now(),
        };
        writeRaw(roomKey, JSON.stringify(next));
      }
      (['artworks', 'votes', 'reactions'] as Kind[]).forEach((kind) => {
        const key = keyOf(kind, roomId);
        writeRaw(key, JSON.stringify([]));
        emit(key);
      });
      emit(roomKey);
    },

    async clearRoom(roomId: string) {
      (['room', 'participants', 'artworks', 'votes', 'reactions'] as Kind[]).forEach((kind) => {
        const key = keyOf(kind, roomId);
        try {
          localStorage.removeItem(key);
        } catch {
          /* ignore */
        }
        memoryFallback.delete(key);
        emit(key);
      });
    },
  };
}
