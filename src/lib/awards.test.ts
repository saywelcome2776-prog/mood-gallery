import { describe, expect, it } from 'vitest';
import { computeAwards } from './awards';
import type { Artwork, Reaction, Vote } from './types';

function artwork(id: string, createdAt: number, caption = id): Artwork {
  return {
    id,
    participantId: id,
    nickname: `참여자 ${id}`,
    caption,
    imageData: 'data:image/webp;base64,AAAA',
    createdAt,
    updatedAt: createdAt,
    ownerUid: 'uid',
  };
}

function vote(voterId: string, artworkId: string): Vote {
  return { id: voterId, voterId, voterNickname: voterId, artworkId, createdAt: 0, ownerUid: 'uid' };
}

function reaction(artworkId: string, emoji: Reaction['emoji'], participantId: string): Reaction {
  return {
    id: `${artworkId}__${emoji}__${participantId}`,
    artworkId,
    emoji,
    participantId,
    createdAt: 0,
    ownerUid: 'uid',
  };
}

describe('computeAwards', () => {
  it('득표수로 1·2·3위를 정한다', () => {
    const artworks = [artwork('a', 1), artwork('b', 2), artwork('c', 3)];
    const votes = [vote('v1', 'b'), vote('v2', 'b'), vote('v3', 'c')];
    const result = computeAwards(artworks, votes, []);
    expect(result.place[0]?.artwork.id).toBe('b');
    expect(result.place[1]?.artwork.id).toBe('c');
    expect(result.place[2]?.artwork.id).toBe('a');
    expect(result.totalVotes).toBe(3);
    expect(result.voterCount).toBe(3);
  });

  it('동점이면 반응 수, 그다음 먼저 출품한 작품이 앞선다', () => {
    const artworks = [artwork('a', 10), artwork('b', 5)];
    const votes = [vote('v1', 'a'), vote('v2', 'b')];
    const reactions = [reaction('b', 'relate', 'p1'), reaction('b', 'relate', 'p2')];
    const result = computeAwards(artworks, votes, reactions);
    expect(result.place[0]?.artwork.id).toBe('b');
  });

  it('특별상은 반응 종류별 최다 작품에 준다', () => {
    const artworks = [artwork('a', 1), artwork('b', 2), artwork('c', 3)];
    const reactions = [
      reaction('a', 'relate', 'p1'),
      reaction('a', 'relate', 'p2'),
      reaction('b', 'clap', 'p1'),
      reaction('c', 'fire', 'p1'),
      reaction('c', 'fire', 'p2'),
      reaction('c', 'cheer', 'p3'),
    ];
    const result = computeAwards(artworks, [], reactions);
    expect(result.specials.relate?.artwork.id).toBe('a');
    expect(result.specials.naming?.artwork.id).toBe('b');
    expect(result.specials.picasso?.artwork.id).toBe('c');
    expect(result.totalReactions).toBe(6);
  });

  it('반응이 없으면 특별상 수상자는 없다', () => {
    const result = computeAwards([artwork('a', 1)], [], []);
    expect(result.specials.relate).toBeNull();
    expect(result.specials.naming).toBeNull();
    expect(result.specials.picasso).toBeNull();
    expect(result.place[0]?.artwork.id).toBe('a');
  });

  it('작품이 없으면 순위도 비어 있다', () => {
    const result = computeAwards([], [], []);
    expect(result.place).toEqual([null, null, null]);
    expect(result.ranked).toHaveLength(0);
  });
});
