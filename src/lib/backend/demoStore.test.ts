import { describe, expect, it } from 'vitest';
import { createDemoBackend } from './demoStore';
import type { Artwork, Participant, Reaction, Room, Vote } from '../types';
import { hashPin } from '../utils';

const CODE = '4821';

async function makeRoom() {
  const backend = createDemoBackend();
  await backend.createRoom({
    code: CODE,
    hostPinHash: await hashPin('1234'),
    presetKey: 'brain',
    topic: '지금 내 뇌 상태',
    timerSeconds: 60,
  });
  return backend;
}

describe('demo backend', () => {
  it('방을 만들고 코드로 찾는다', async () => {
    const backend = await makeRoom();
    const room = await backend.getRoom(CODE);
    expect(room?.code).toBe(CODE);
    expect(room?.phase).toBe('lobby');
    expect(await backend.roomExists(CODE)).toBe(true);
    expect(await backend.roomExists('0000')).toBe(false);
  });

  it('같은 문서 id로 다시 출품하면 작품이 늘지 않고 교체된다', async () => {
    const backend = await makeRoom();
    const seen: Artwork[][] = [];
    const stop = backend.subscribeArtworks(CODE, (items) => seen.push(items));

    await backend.submitArtwork(CODE, {
      participantId: 'p1',
      nickname: '김선생',
      caption: '카페인 수혈 시급',
      imageData: 'data:image/webp;base64,AAAA',
    });
    await backend.submitArtwork(CODE, {
      participantId: 'p1',
      nickname: '김선생',
      caption: '두 번째 시도',
      imageData: 'data:image/webp;base64,BBBB',
    });

    const latest = seen[seen.length - 1];
    expect(latest).toHaveLength(1);
    expect(latest[0].caption).toBe('두 번째 시도');
    stop();
  });

  it('한 사람은 한 표만 갖고, 다른 작품을 고르면 옮겨진다', async () => {
    const backend = await makeRoom();
    const votes: Vote[][] = [];
    const stop = backend.subscribeVotes(CODE, (items) => votes.push(items));

    await backend.castVote(CODE, 'p1', '김선생', 'a1');
    await backend.castVote(CODE, 'p1', '김선생', 'a2');
    await backend.castVote(CODE, 'p2', '이선생', 'a2');

    const latest = votes[votes.length - 1];
    expect(latest).toHaveLength(2);
    expect(latest.find((vote) => vote.voterId === 'p1')?.artworkId).toBe('a2');
    stop();
  });

  it('반응은 같은 이모지를 다시 누르면 취소된다', async () => {
    const backend = await makeRoom();
    const reactions: Reaction[][] = [];
    const stop = backend.subscribeReactions(CODE, (items) => reactions.push(items));

    expect(await backend.toggleReaction(CODE, 'a1', 'relate', 'p1')).toBe(true);
    expect(await backend.toggleReaction(CODE, 'a1', 'fire', 'p1')).toBe(true);
    expect(await backend.toggleReaction(CODE, 'a1', 'relate', 'p1')).toBe(false);

    const latest = reactions[reactions.length - 1];
    expect(latest).toHaveLength(1);
    expect(latest[0].emoji).toBe('fire');
    stop();
  });

  it('새 라운드는 그림·투표·반응만 지우고 참여자는 남긴다', async () => {
    const backend = await makeRoom();
    const participants: Participant[][] = [];
    const rooms: Room[] = [];
    const stopP = backend.subscribeParticipants(CODE, (items) => participants.push(items));
    const stopR = backend.subscribeRoom(CODE, (room) => {
      if (room) rooms.push(room);
    });

    await backend.joinRoom(CODE, 'p1', '김선생');
    await backend.submitArtwork(CODE, {
      participantId: 'p1',
      nickname: '김선생',
      caption: '무제',
      imageData: 'data:image/webp;base64,AAAA',
    });
    await backend.castVote(CODE, 'p1', '김선생', 'p1');
    await backend.toggleReaction(CODE, 'p1', 'clap', 'p1');

    await backend.resetRound(CODE, 2, { presetKey: 'lunch', topic: '점심 후 텐션', timerSeconds: 90 });

    expect(await backend.getRoom(CODE)).toMatchObject({
      round: 2,
      phase: 'lobby',
      topic: '점심 후 텐션',
      timerSeconds: 90,
      revealStage: 0,
    });
    expect(participants[participants.length - 1]).toHaveLength(1);

    const artworks: Artwork[][] = [];
    const stopA = backend.subscribeArtworks(CODE, (items) => artworks.push(items));
    expect(artworks[artworks.length - 1]).toHaveLength(0);
    stopA();
    stopP();
    stopR();
  });

  it('방을 지우면 방도 사라진다', async () => {
    const backend = await makeRoom();
    await backend.joinRoom(CODE, 'p1', '김선생');
    await backend.clearRoom(CODE);
    expect(await backend.getRoom(CODE)).toBeNull();
    expect(proxyCount(backend)).toBe(0);
  });
});

function proxyCount(_backend: unknown): number {
  // clearRoom 이후 참여자 목록이 비었는지 확인하기 위한 헬퍼
  const raw = localStorage.getItem(`mg:v1:part:${CODE}`);
  if (raw === null) return 0;
  return (JSON.parse(raw) as unknown[]).length;
}
