import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Query,
} from 'firebase/firestore';
import { getFirebase } from '../firebase';
import type { Artwork, CreateRoomInput, EmojiKey, Participant, Reaction, Room, SubmitArtworkInput, Vote } from '../types';
import type { Backend, RoomPatch, RoundOptions, Unsubscribe } from './store';

const now = () => Date.now();

function toRoom(id: string, data: Record<string, unknown>): Room {
  return {
    id,
    code: (data.code as string) ?? id,
    hostUid: (data.hostUid as string) ?? '',
    hostPinHash: (data.hostPinHash as string) ?? '',
    presetKey: (data.presetKey as Room['presetKey']) ?? 'brain',
    topic: (data.topic as string) ?? '',
    timerSeconds: (data.timerSeconds as number) ?? 90,
    phase: (data.phase as Room['phase']) ?? 'lobby',
    round: (data.round as number) ?? 1,
    createdAt: (data.createdAt as number) ?? 0,
    updatedAt: (data.updatedAt as number) ?? 0,
    phaseStartedAt: (data.phaseStartedAt as number) ?? 0,
    timerEndsAt: (data.timerEndsAt as number | null) ?? null,
    revealStage: (data.revealStage as number) ?? 0,
  };
}

export function createFirestoreBackend(): Backend {
  const handles = getFirebase();
  if (!handles) throw new Error('Firebase is not configured');
  const { db, auth } = handles;

  const uid = auth.currentUser?.uid ?? '';
  const roomDoc = (roomId: string) => doc(db, 'rooms', roomId);
  const sub = (roomId: string, name: string) => collection(db, 'rooms', roomId, name);

  async function deleteAll(ref: Query) {
    const snap = await getDocs(ref);
    // Firestore 규칙의 문서 접근 한도(요청당 10~20회)를 넘지 않도록
    // 10개씩 끊어서, 조금씩 병렬로 지움니다.
    const chunks: (typeof snap.docs)[] = [];
    for (let i = 0; i < snap.docs.length; i += 10) {
      chunks.push(snap.docs.slice(i, i + 10));
    }
    for (let i = 0; i < chunks.length; i += 3) {
      await Promise.all(
        chunks.slice(i, i + 3).map(async (chunk) => {
          const batch = writeBatch(db);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }),
      );
    }
  }

  function watch<T>(
    roomId: string,
    build: (id: string) => Query,
    map: (id: string, data: Record<string, unknown>) => T,
    cb: (items: T[]) => void,
    onError?: (e: Error) => void,
  ): Unsubscribe {
    return onSnapshot(
      build(roomId),
      (snap) => cb(snap.docs.map((d) => map(d.id, d.data() as Record<string, unknown>))),
      (error) => onError?.(error),
    );
  }

  return {
    mode: 'live',
    uid,

    async createRoom(input: CreateRoomInput) {
      const payload = {
        code: input.code,
        hostUid: auth.currentUser?.uid ?? '',
        hostPinHash: input.hostPinHash,
        presetKey: input.presetKey,
        topic: input.topic,
        timerSeconds: input.timerSeconds,
        phase: 'lobby',
        round: 1,
        createdAt: now(),
        updatedAt: now(),
        phaseStartedAt: now(),
        timerEndsAt: null,
        revealStage: 0,
      };
      await setDoc(roomDoc(input.code), payload);
    },

    async roomExists(roomId: string) {
      const snap = await getDoc(roomDoc(roomId));
      if (!snap.exists()) return false;
      const data = snap.data() as Record<string, unknown>;
      const createdAt = (data.createdAt as number) ?? 0;
      // 6시간 지난 방은 재사용 가능한 코드로 봅니다.
      return now() - createdAt < 6 * 60 * 60 * 1000;
    },

    async getRoom(roomId: string) {
      const snap = await getDoc(roomDoc(roomId));
      if (!snap.exists()) return null;
      return toRoom(roomId, snap.data() as Record<string, unknown>);
    },

    subscribeRoom(roomId, cb, onError) {
      return onSnapshot(
        roomDoc(roomId),
        (snap) => cb(snap.exists() ? toRoom(roomId, snap.data() as Record<string, unknown>) : null),
        (error) => onError?.(error),
      );
    },

    subscribeParticipants(roomId, cb, onError) {
      return watch<Participant>(
        roomId,
        (id) => query(sub(id, 'participants'), orderBy('joinedAt', 'asc')),
        (id, data) => ({
          id,
          nickname: (data.nickname as string) ?? '',
          joinedAt: (data.joinedAt as number) ?? 0,
          lastSeenAt: (data.lastSeenAt as number) ?? 0,
          ownerUid: (data.ownerUid as string) ?? '',
        }),
        cb,
        onError,
      );
    },

    subscribeArtworks(roomId, cb, onError) {
      return watch<Artwork>(
        roomId,
        (id) => query(sub(id, 'artworks'), orderBy('createdAt', 'asc')),
        (id, data) => ({
          id,
          participantId: (data.participantId as string) ?? '',
          nickname: (data.nickname as string) ?? '',
          caption: (data.caption as string) ?? '',
          imageData: (data.imageData as string) ?? '',
          createdAt: (data.createdAt as number) ?? 0,
          updatedAt: (data.updatedAt as number) ?? 0,
          ownerUid: (data.ownerUid as string) ?? '',
        }),
        cb,
        onError,
      );
    },

    subscribeVotes(roomId, cb, onError) {
      return watch<Vote>(
        roomId,
        (id) => sub(id, 'votes'),
        (id, data) => ({
          id,
          voterId: (data.voterId as string) ?? id,
          voterNickname: (data.voterNickname as string) ?? '',
          artworkId: (data.artworkId as string) ?? '',
          createdAt: (data.createdAt as number) ?? 0,
          ownerUid: (data.ownerUid as string) ?? '',
        }),
        cb,
        onError,
      );
    },

    subscribeReactions(roomId, cb, onError) {
      return watch<Reaction>(
        roomId,
        (id) => sub(id, 'reactions'),
        (id, data) => ({
          id,
          artworkId: (data.artworkId as string) ?? '',
          emoji: (data.emoji as EmojiKey) ?? 'relate',
          participantId: (data.participantId as string) ?? '',
          createdAt: (data.createdAt as number) ?? 0,
          ownerUid: (data.ownerUid as string) ?? '',
        }),
        cb,
        onError,
      );
    },

    async joinRoom(roomId, participantId, nickname) {
      await setDoc(
        doc(sub(roomId, 'participants'), participantId),
        {
          nickname,
          joinedAt: now(),
          lastSeenAt: now(),
          ownerUid: auth.currentUser?.uid ?? '',
        },
        { merge: true },
      );
    },

    async updateRoom(roomId, patch: RoomPatch) {
      await updateDoc(roomDoc(roomId), { ...patch, updatedAt: now() });
    },

    async leaveRoom(roomId, participantId) {
      await deleteDoc(doc(sub(roomId, 'participants'), participantId));
    },

    async submitArtwork(roomId, input: SubmitArtworkInput) {
      await setDoc(doc(sub(roomId, 'artworks'), input.participantId), {
        participantId: input.participantId,
        nickname: input.nickname,
        caption: input.caption,
        imageData: input.imageData,
        createdAt: now(),
        updatedAt: now(),
        ownerUid: auth.currentUser?.uid ?? '',
      });
    },

    async withdrawArtwork(roomId, participantId) {
      await deleteDoc(doc(sub(roomId, 'artworks'), participantId));
    },

    async castVote(roomId, voterId, voterNickname, artworkId) {
      // 문서 id = 투표자 id → 한 사람당 한 표만 유지됩니다.
      await setDoc(doc(sub(roomId, 'votes'), voterId), {
        voterId,
        voterNickname,
        artworkId,
        createdAt: now(),
        ownerUid: auth.currentUser?.uid ?? '',
      });
    },

    async toggleReaction(roomId, artworkId, emoji, participantId) {
      const reactionId = `${artworkId}__${emoji}__${participantId}`;
      const ref = doc(sub(roomId, 'reactions'), reactionId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await deleteDoc(ref);
        return false;
      }
      await setDoc(ref, {
        artworkId,
        emoji,
        participantId,
        createdAt: now(),
        ownerUid: auth.currentUser?.uid ?? '',
      });
      return true;
    },

    async resetRound(roomId, round: number, options: RoundOptions) {
      await deleteAll(sub(roomId, 'artworks'));
      await deleteAll(sub(roomId, 'votes'));
      await deleteAll(sub(roomId, 'reactions'));
      await updateDoc(roomDoc(roomId), {
        phase: 'lobby',
        round,
        presetKey: options.presetKey,
        topic: options.topic,
        timerSeconds: options.timerSeconds,
        timerEndsAt: null,
        revealStage: 0,
        phaseStartedAt: now(),
        updatedAt: now(),
      });
    },

    async clearRoom(roomId: string) {
      await deleteAll(sub(roomId, 'artworks'));
      await deleteAll(sub(roomId, 'votes'));
      await deleteAll(sub(roomId, 'reactions'));
      await deleteAll(sub(roomId, 'participants'));
      await deleteDoc(roomDoc(roomId));
    },
  };
}
