import type { Artwork, AwardEntry, AwardResults, EmojiKey, Reaction, Vote } from './types';

const emptyCounts = (): Record<EmojiKey, number> => ({ relate: 0, cheer: 0, fire: 0, clap: 0 });

/**
 * 투표 → 반응 → 먼저 출품한 순서로 순위를 정합니다.
 * 특별상은 반응 종류별 최다 득표자이며, 반응이 하나도 없으면 수상자가 없습니다(동점은 먼저 출품한 작품).
 */
export function computeAwards(artworks: Artwork[], votes: Vote[], reactions: Reaction[]): AwardResults {
  const voteCount = new Map<string, number>();
  votes.forEach((vote) => {
    voteCount.set(vote.artworkId, (voteCount.get(vote.artworkId) ?? 0) + 1);
  });

  const reactionCount = new Map<string, Record<EmojiKey, number>>();
  reactions.forEach((reaction) => {
    const counts = reactionCount.get(reaction.artworkId) ?? emptyCounts();
    counts[reaction.emoji] = (counts[reaction.emoji] ?? 0) + 1;
    reactionCount.set(reaction.artworkId, counts);
  });

  const entries: AwardEntry[] = artworks.map((artwork) => {
    const counts = reactionCount.get(artwork.id) ?? emptyCounts();
    const totalReactions = counts.relate + counts.cheer + counts.fire + counts.clap;
    return {
      artwork,
      votes: voteCount.get(artwork.id) ?? 0,
      reactions: counts,
      totalReactions,
    };
  });

  const ranked = [...entries].sort((a, b) => {
    if (b.votes !== a.votes) return b.votes - a.votes;
    if (b.totalReactions !== a.totalReactions) return b.totalReactions - a.totalReactions;
    return a.artwork.createdAt - b.artwork.createdAt;
  });

  const pickBest = (score: (entry: AwardEntry) => number): AwardEntry | null => {
    let best: AwardEntry | null = null;
    let bestScore = 0;
    ranked.forEach((entry) => {
      const value = score(entry);
      if (value > bestScore) {
        bestScore = value;
        best = entry;
      }
    });
    return bestScore > 0 ? best : null;
  };

  const specials = {
    relate: pickBest((entry) => entry.reactions.relate),
    naming: pickBest((entry) => entry.reactions.clap),
    // 올해의 피카소상: 🔥 최다. 🔥가 하나도 없으면 전체 반응이 가장 많은 작품.
    picasso: pickBest((entry) => entry.reactions.fire) ?? pickBest((entry) => entry.totalReactions),
  };

  return {
    ranked,
    place: [ranked[0] ?? null, ranked[1] ?? null, ranked[2] ?? null],
    specials,
    totalVotes: votes.length,
    totalReactions: reactions.length,
    voterCount: new Set(votes.map((vote) => vote.voterId)).size,
  };
}

export function countReactionsByArtwork(reactions: Reaction[]): Map<string, Record<EmojiKey, number>> {
  const map = new Map<string, Record<EmojiKey, number>>();
  reactions.forEach((reaction) => {
    const counts = map.get(reaction.artworkId) ?? emptyCounts();
    counts[reaction.emoji] = (counts[reaction.emoji] ?? 0) + 1;
    map.set(reaction.artworkId, counts);
  });
  return map;
}
