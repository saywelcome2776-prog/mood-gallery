import * as React from 'react';
import { explainFirestoreError } from '../lib/errors';
import type { Backend } from '../lib/backend/store';
import type { RoomState } from '../lib/types';

const EMPTY: RoomState = {
  room: null,
  participants: [],
  artworks: [],
  votes: [],
  reactions: [],
  loading: true,
  error: null,
};

/** 방 문서와 하위 컬렉션 4종을 실시간으로 구독합니다. */
export function useRoom(backend: Backend, roomId: string | null): RoomState {
  const [state, setState] = React.useState<RoomState>(EMPTY);

  React.useEffect(() => {
    if (!roomId) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    setState({ ...EMPTY, loading: true });
    const onError = (error: Error) =>
      setState((prev) => ({ ...prev, error: explainFirestoreError(error), loading: false }));

    const unsubRoom = backend.subscribeRoom(
      roomId,
      (room) => setState((prev) => ({ ...prev, room, loading: false })),
      onError,
    );
    const unsubParticipants = backend.subscribeParticipants(
      roomId,
      (participants) => setState((prev) => ({ ...prev, participants })),
      onError,
    );
    const unsubArtworks = backend.subscribeArtworks(
      roomId,
      (artworks) => setState((prev) => ({ ...prev, artworks })),
      onError,
    );
    const unsubVotes = backend.subscribeVotes(
      roomId,
      (votes) => setState((prev) => ({ ...prev, votes })),
      onError,
    );
    const unsubReactions = backend.subscribeReactions(
      roomId,
      (reactions) => setState((prev) => ({ ...prev, reactions })),
      onError,
    );

    return () => {
      unsubRoom();
      unsubParticipants();
      unsubArtworks();
      unsubVotes();
      unsubReactions();
    };
  }, [backend, roomId]);

  return state;
}
