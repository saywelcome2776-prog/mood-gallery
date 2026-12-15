import * as React from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  LogOut,
  Send,
  Timer as TimerIcon,
  Trophy,
  Users,
} from 'lucide-react';
import { computeAwards, countReactionsByArtwork } from '../lib/awards';
import { useBackend, useBackendInfo } from '../lib/BackendContext';
import { explainFirestoreError } from '../lib/errors';
import { DEMO_IMAGE_MAX_SIZE, DEMO_IMAGE_QUALITY, LIVE_IMAGE_MAX_SIZE, LIVE_IMAGE_QUALITY } from '../lib/config';
import { navigate } from '../lib/router';
import { clearMe, createMe, loadMe, saveMe, type Me } from '../lib/session';
import { EMOJIS, TOPIC_PRESETS, type Artwork, type EmojiKey, type Room, type Vote } from '../lib/types';
import { normalizeCaption, normalizeNickname } from '../lib/utils';
import { useNow } from '../hooks/useNow';
import { useRoom } from '../hooks/useRoom';
import { AwardsStage } from '../components/AwardsStage';
import { DrawingCanvas, type DrawingCanvasHandle } from '../components/DrawingCanvas';
import { Lightbox } from './HostStage';
import { Badge, Button, Card, cx, Input, Toast } from '../components/ui';
import { LogoMark } from './Landing';

const EMPTY_COUNTS = (): Record<EmojiKey, number> => ({ relate: 0, cheer: 0, fire: 0, clap: 0 });

export function ParticipantView({ code }: { code: string }) {
  const backend = useBackend();
  const { mode } = useBackendInfo();
  const state = useRoom(backend, code);
  const [me, setMe] = React.useState<Me | null>(() => loadMe(code));
  const [toast, setToast] = React.useState<string | null>(null);
  const [toastError, setToastError] = React.useState(false);

  const showToast = React.useCallback((message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.setTimeout(() => setToast(null), 3000);
  }, []);

  const { room, artworks, participants, votes, reactions, loading } = state;
  const phaseKey = room?.phase ?? 'none';

  React.useEffect(() => {
    const id = window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    return () => window.cancelAnimationFrame(id);
  }, [phaseKey]);

  if (!me) {
    return <JoinInline code={code} onJoined={(value) => setMe(value)} />;
  }

  if (loading && !room) {
    return (
      <div className="wall-texture flex min-h-full items-center justify-center px-6">
        <p className="text-[13px] text-stone">전시회에 들어가는 중...</p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="wall-texture flex min-h-full items-center justify-center px-6">
        <div className="max-w-xs text-center">
          <p className="label">Mood Gallery</p>
          <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">전시회가 닫혔어요</h1>
          <p className="mt-3 text-[13px] leading-relaxed text-stone">
            방이 종료되었거나 코드가 바뀌었습니다. 강사에게 새 방 코드를 받아 주세요.
          </p>
          <Button className="mt-6" onClick={() => navigate('')}>
            처음으로
          </Button>
        </div>
      </div>
    );
  }

  const awards = computeAwards(artworks, votes, reactions);
  const reactionMap = countReactionsByArtwork(reactions);
  const myReactions = new Set(reactions.filter((r) => r.participantId === me.id).map((r) => `${r.artworkId}:${r.emoji}`));
  const myVote = votes.find((vote) => vote.voterId === me.id) ?? null;
  const myArtwork = artworks.find((artwork) => artwork.participantId === me.id) ?? null;

  const leave = async () => {
    try {
      await backend.leaveRoom(code, me.id);
    } catch {
      /* 나가기는 실패해도 그대로 진행 */
    }
    clearMe(code);
    navigate('');
  };

  return (
    <div className="wall-texture flex min-h-full flex-col">
      <header
        className={cx(
          'sticky top-0 z-30 border-b backdrop-blur-md',
          room.phase === 'awards'
            ? 'border-white/10 bg-night/90 text-paper'
            : 'border-line bg-paper/90',
        )}
      >
        <div className="flex items-center gap-2 px-4 py-2.5">
          <LogoMark className="h-7 w-7" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-tight tracking-[-0.01em]">{room.topic}</p>
            <p className={cx('text-[10px] uppercase tracking-[0.16em]', room.phase === 'awards' ? 'text-paper/40' : 'text-stone')}>
              Round {room.round} · {PHASE_LABEL[room.phase]}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {room.phase === 'drawing' && room.timerEndsAt ? (
              <ParticipantTimer timerEndsAt={room.timerEndsAt} />
            ) : null}
            <span
              className={cx(
                'hidden rounded-full border px-2.5 py-1 text-[11.5px] sm:inline',
                room.phase === 'awards'
                  ? 'border-white/20 bg-white/10 text-paper/80'
                  : 'border-line bg-surface text-ink-soft',
              )}
            >
              {me.nickname}
            </span>
            <button
              onClick={leave}
              aria-label="나가기"
              title="나가기"
              className={cx(
                'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                room.phase === 'awards'
                  ? 'text-paper/50 hover:bg-white/10 hover:text-paper'
                  : 'text-stone hover:bg-black/5 hover:text-ink',
              )}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {room.phase === 'lobby' ? (
          <WaitingRoom
            topic={room.topic}
            round={room.round}
            timerSeconds={room.timerSeconds}
            nickname={me.nickname}
            count={participants.length}
            sample={TOPIC_PRESETS.find((preset) => preset.key === room.presetKey)?.sample ?? '예: 카페인 수혈 시급'}
          />
        ) : null}

        {room.phase === 'drawing' ? (
          <DrawingStage
            code={code}
            room={room}
            me={me}
            myArtwork={myArtwork}
            done={artworks.length}
            total={participants.length}
            demo={mode === 'demo'}
            showToast={showToast}
          />
        ) : null}

        {room.phase === 'gallery' ? (
          <GalleryStage
            artworks={artworks}
            me={me}
            reactionMap={reactionMap}
            myReactions={myReactions}
            myVoteId={myVote?.artworkId ?? null}
            votes={votes}
            participants={participants.length}
            onVote={async (artworkId) => {
              try {
                await backend.castVote(code, me.id, me.nickname, artworkId);
                showToast('한 표를 행사했어요');
              } catch (error) {
                showToast(explainFirestoreError(error), true);
              }
            }}
            onToggle={async (artworkId, emoji) => {
              try {
                await backend.toggleReaction(code, artworkId, emoji, me.id);
              } catch (error) {
                showToast(explainFirestoreError(error), true);
              }
            }}
          />
        ) : null}

        {room.phase === 'awards' ? (
          <>
            <AwardsStage
              awards={awards}
              revealStage={room.revealStage}
              round={room.round}
              variant="participant"
              hasArtworks={artworks.length > 0}
            />
            <div className="night-wall px-5 pb-10">
              <div className="mx-auto max-w-md">
                <FooterNote />
              </div>
            </div>
          </>
        ) : null}
      </main>

      <Toast message={toast} tone={toastError ? 'error' : 'info'} />
    </div>
  );
}

const PHASE_LABEL = {
  lobby: '대기실',
  drawing: '그리기',
  gallery: '감상·투표',
  awards: '시상식',
} as const;

function FooterNote() {
  return (
    <p className="text-center text-[11px] leading-relaxed text-paper/25">
      수업이 끝나면 강사가 데이터를 비웁니다 · 남는 그림은 없어요
    </p>
  );
}

function ParticipantTimer({ timerEndsAt }: { timerEndsAt: number }) {
  const now = useNow(250);
  const remaining = Math.max(0, timerEndsAt - now);
  const seconds = Math.ceil(remaining / 1000);
  const urgent = remaining <= 10_000;
  const done = remaining <= 0;
  return (
    <span
      className={cx(
        'inline-flex h-8 items-center gap-1 rounded-full border px-2.5 font-mono text-[12px] tabular',
        done || urgent ? 'border-gold/50 bg-[#3a2a0a] text-gold' : 'border-line bg-surface text-ink',
      )}
    >
      <TimerIcon size={12} />
      {Math.floor(seconds / 60)}:{(seconds % 60).toString().padStart(2, '0')}
    </span>
  );
}

/* ------------------------------ inline join ------------------------------- */

function JoinInline({ code, onJoined }: { code: string; onJoined: (me: Me) => void }) {
  const backend = useBackend();
  const [nickname, setNickname] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const clean = normalizeNickname(nickname);
    if (!clean) {
      setError('닉네임을 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const room = await backend.getRoom(code);
      if (!room) {
        setError('방을 찾을 수 없어요.');
        return;
      }
      const me = createMe(clean);
      await backend.joinRoom(code, me.id, me.nickname);
      saveMe(code, me);
      onJoined(me);
    } catch (e) {
      setError(explainFirestoreError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wall-texture flex min-h-full items-center justify-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm">
        <p className="label text-center">Room {code}</p>
        <h1 className="mt-3 text-center text-[26px] font-semibold tracking-[-0.03em]">마음 전시회</h1>
        <p className="mt-2 text-center text-[13px] text-stone">입장할 닉네임을 정해 주세요</p>
        <div className="mt-6 space-y-3">
          <Input
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            maxLength={12}
            placeholder="예: 수원 3조 김선생"
            aria-label="닉네임"
            autoFocus
          />
          {error ? <p className="text-[12.5px] font-medium text-[#fca5a5]">{error}</p> : null}
          <Button type="submit" full size="lg" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null}
            전시회 입장
          </Button>
          <button
            type="button"
            onClick={() => navigate('')}
            className="flex w-full items-center justify-center gap-1.5 text-[12px] text-stone hover:text-ink"
          >
            <ArrowLeft size={13} /> 방 코드 다시 입력
          </button>
        </div>
      </form>
    </div>
  );
}

/* -------------------------------- waiting -------------------------------- */

function WaitingRoom({
  topic,
  round,
  timerSeconds,
  nickname,
  count,
  sample,
}: {
  topic: string;
  round: number;
  timerSeconds: number;
  nickname: string;
  count: number;
  sample: string;
}) {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-5 py-10">
      <div className="anim-up">
        <div className="flex items-center gap-2">
          <Badge tone="dark">Round {round}</Badge>
          <Badge>{timerSeconds}초</Badge>
        </div>
        <p className="label mt-8">오늘의 주제</p>
        <h1 className="mt-2 text-[34px] font-semibold leading-[1.05] tracking-[-0.04em]">{topic}</h1>
        <p className="mt-3 text-[13px] leading-relaxed text-stone">
          그림을 다 그리면 한 줄 제목을 붙여요. — {sample}
        </p>

        <Card className="mt-8 flex items-center gap-3 px-4 py-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-paper">
            {nickname.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold">{nickname}</p>
            <p className="text-[11.5px] text-stone">입장 완료</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 text-[12px] text-stone">
            <Users size={13} />
            {count}명
          </div>
        </Card>

        <div className="mt-10 flex flex-col items-center gap-3">
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="anim-pulse-dot h-2 w-2 rounded-full bg-stone-light"
                style={{ animationDelay: `${i * 240}ms` }}
              />
            ))}
          </div>
          <p className="text-center text-[12.5px] leading-relaxed text-stone">
            강사가 <span className="font-semibold text-ink">그리기 시작</span>을 누르면
            <br />
            {timerSeconds}초 타이머가 함께 돌아갑니다.
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- drawing -------------------------------- */

function DrawingStage({
  code,
  room,
  me,
  myArtwork,
  done,
  total,
  demo,
  showToast,
}: {
  code: string;
  room: Room;
  me: Me;
  myArtwork: Artwork | null;
  done: number;
  total: number;
  demo: boolean;
  showToast: (message: string, isError?: boolean) => void;
}) {
  const backend = useBackend();
  const canvasRef = React.useRef<DrawingCanvasHandle | null>(null);
  const [caption, setCaption] = React.useState(myArtwork?.caption ?? '');
  const [editing, setEditing] = React.useState(!myArtwork);
  const [submitting, setSubmitting] = React.useState(false);
  const autoSubmitted = React.useRef(false);
  const loadedRef = React.useRef(false);
  const now = useNow(300);
  const remaining = room.timerEndsAt ? Math.max(0, room.timerEndsAt - now) : null;
  const timeUp = remaining !== null && remaining <= 0;

  const maxSize = demo ? DEMO_IMAGE_MAX_SIZE : LIVE_IMAGE_MAX_SIZE;
  const quality = demo ? DEMO_IMAGE_QUALITY : LIVE_IMAGE_QUALITY;

  React.useEffect(() => {
    if (!editing) return;
    if (!myArtwork || loadedRef.current) return;
    loadedRef.current = true;
    void canvasRef.current?.load(myArtwork.imageData);
  }, [editing, myArtwork]);

  const submit = React.useCallback(
    async (auto = false) => {
      const handle = canvasRef.current;
      if (!handle || submitting) return;
      if (handle.isBlank()) {
        if (!auto) showToast('한 획이라도 그려야 출품할 수 있어요');
        return;
      }
      setSubmitting(true);
      try {
        const imageData = handle.toDataUrl({ maxSize, quality });
        await backend.submitArtwork(code, {
          participantId: me.id,
          nickname: me.nickname,
          caption: normalizeCaption(caption) || '무제',
          imageData,
        });
        setEditing(false);
        showToast(auto ? '시간이 끝나 자동으로 출품했어요' : '작품을 출품했어요');
      } catch (error) {
        showToast(explainFirestoreError(error), true);
      } finally {
        setSubmitting(false);
      }
    },
    [backend, caption, code, maxSize, me.id, me.nickname, quality, showToast, submitting],
  );

  React.useEffect(() => {
    if (!timeUp || myArtwork || autoSubmitted.current || !editing) return;
    const handle = canvasRef.current;
    if (!handle || handle.isBlank()) return;
    autoSubmitted.current = true;
    void submit(true);
  }, [timeUp, myArtwork, editing, submit]);

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-[calc(1.75rem+env(safe-area-inset-bottom))] pt-4">
      <div className="flex items-center justify-between gap-3">
        <p className="label">
          {room.round}라운드 · {myArtwork ? '출품 완료' : '그리는 중'}
        </p>
        <p className="text-[11.5px] tabular text-stone">
          {done}/{total}명 출품
        </p>
      </div>

      {editing ? (
        <>
          <div className="mt-3">
            <DrawingCanvas ref={canvasRef} disabled={timeUp} />
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <label htmlFor="caption" className="label label-ink">
                한 줄 제목
              </label>
              <span className="text-[11px] text-stone-light">{caption.length}/40</span>
            </div>
            <Input
              id="caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value.slice(0, 40))}
              placeholder="예: 카페인 수혈 시급"
              maxLength={40}
              className="mt-2 h-12 text-[15px]"
            />
          </div>

          {timeUp ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-center">
                <p className="text-[13px] font-semibold text-gold">시간 종료</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#fde047]/80">
                  그린 그림은 자동으로 출품됩니다. 잠시만 기다려 주세요.
                </p>
              </div>
              <Button
                full
                size="lg"
                variant="accent"
                disabled={submitting}
                onClick={() => void submit(false)}
              >
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                지금 출품하기
              </Button>
            </div>
          ) : (
            <Button
              full
              size="lg"
              variant="accent"
              className="mt-4"
              disabled={submitting}
              onClick={() => void submit(false)}
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
              작품 출품하기
            </Button>
          )}

          <p className="mt-3 text-center text-[11px] leading-relaxed text-stone">
            출품하면 갤러리에 바로 걸립니다 · 마감 전까지 다시 고칠 수 있어요
          </p>
        </>
      ) : (
        <SubmittedView
          artwork={myArtwork}
          onEdit={() => {
            setCaption(myArtwork?.caption ?? '');
            setEditing(true);
          }}
          count={done}
          total={total}
          canEdit={!timeUp}
          submitting={submitting}
        />
      )}
    </div>
  );
}

function SubmittedView({
  artwork,
  onEdit,
  count,
  total,
  canEdit,
  submitting,
}: {
  artwork: Artwork | null;
  onEdit: () => void;
  count: number;
  total: number;
  canEdit: boolean;
  submitting: boolean;
}) {
  return (
    <div className="anim-up mt-4">
      {artwork ? (
        <div className="frame-mat mx-auto max-w-[320px] p-3">
          <img
            src={artwork.imageData}
            alt={artwork.caption || '내 작품'}
            className="block h-auto w-full"
            draggable={false}
          />
        </div>
      ) : (
        <div className="flex aspect-square items-center justify-center rounded-2xl border border-dashed border-line">
          <p className="text-[12.5px] text-stone">출품한 작품을 불러오는 중...</p>
        </div>
      )}

      <div className="mt-4 text-center">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-[11.5px] font-semibold text-paper">
          <Check size={12} /> 출품 완료
        </p>
        <h2 className="mt-3 text-[19px] font-semibold leading-snug tracking-[-0.02em]">
          {artwork?.caption || '무제'}
        </h2>
        <p className="mt-1 text-[12px] text-stone">{artwork?.nickname}</p>
      </div>

      <div className="mt-6 flex items-center justify-center gap-1.5 text-[12px] text-stone">
        <Users size={13} />
        {total}명 중 {count}명이 작품을 걸었어요
      </div>

      {canEdit ? (
        <Button variant="outline" full className="mt-5" onClick={onEdit} disabled={submitting}>
          이어서 고치기
        </Button>
      ) : (
        <p className="mt-5 text-center text-[11.5px] text-stone">마감되어 수정할 수 없어요</p>
      )}

      <p className="mt-4 text-center text-[11.5px] leading-relaxed text-stone">
        이제 잠시 쉬어 가세요. 강사가 감상 단계로 넘기면
        <br />
        다른 사람의 작품에 반응하고 한 표를 던질 수 있어요.
      </p>
    </div>
  );
}

/* -------------------------------- gallery -------------------------------- */

function GalleryStage({
  artworks,
  me,
  reactionMap,
  myReactions,
  myVoteId,
  votes,
  participants,
  onVote,
  onToggle,
}: {
  artworks: Artwork[];
  me: Me;
  reactionMap: Map<string, Record<EmojiKey, number>>;
  myReactions: Set<string>;
  myVoteId: string | null;
  votes: Vote[];
  participants: number;
  onVote: (artworkId: string) => Promise<void>;
  onToggle: (artworkId: string, emoji: EmojiKey) => Promise<void>;
}) {
  const [lightbox, setLightbox] = React.useState<string | null>(null);
  const votedCount = new Set(votes.map((vote) => vote.voterId)).size;

  if (artworks.length === 0) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <p className="text-[14px] text-stone">아직 걸린 작품이 없어요.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="label">감상 · 투표</p>
          <h1 className="mt-1.5 text-[22px] font-semibold tracking-[-0.03em]">
            마음에 드는 작품에 한 표
          </h1>
        </div>
        <p className="shrink-0 text-[11.5px] tabular text-stone">
          {votedCount}/{participants} 투표
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-line bg-white/60 px-4 py-3">
        <p className="text-[12px] leading-relaxed text-stone">
          {myVoteId
            ? '투표했어요. 다른 작품을 누르면 표를 옮길 수 있습니다.'
            : '이모지로 반응하고, 가장 마음에 드는 작품에 한 표를 주세요.'}
        </p>
      </div>

      <div className="mt-6 space-y-7">
        {artworks.map((artwork, index) => {
          const isMine = artwork.participantId === me.id;
          const counts = reactionMap.get(artwork.id) ?? EMPTY_COUNTS();
          const voted = myVoteId === artwork.id;
          const mine = new Set(
            EMOJIS.map((meta) => meta.key).filter((key) =>
              myReactions.has(`${artwork.id}:${key}`),
            ),
          );

          return (
            <Card key={artwork.id} className="overflow-hidden">
              <button
                className="block w-full text-left"
                onClick={() => setLightbox(artwork.id)}
                aria-label={`${artwork.caption || '작품'} 크게 보기`}
              >
                <div className="relative aspect-square w-full bg-white p-3">
                  <img
                    src={artwork.imageData}
                    alt={artwork.caption || `${artwork.nickname}의 작품`}
                    className="h-full w-full object-contain"
                    draggable={false}
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[10px] tracking-[0.16em] text-ink-soft">
                    No.{String(index + 1).padStart(2, '0')}
                  </span>
                  {isMine ? (
                    <span className="absolute right-3 top-3 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-paper">
                      내 작품
                    </span>
                  ) : null}
                </div>
              </button>

              <div className="px-4 pb-4 pt-3">
                <h2 className="text-[16px] font-semibold leading-snug tracking-[-0.02em]">
                  {artwork.caption || '무제'}
                </h2>
                <p className="mt-0.5 text-[11.5px] text-stone">{artwork.nickname}</p>

                <div className="mt-3">
                  <ReactionRow
                    counts={counts}
                    mine={mine}
                    disabled={isMine}
                    onToggle={(emoji) => void onToggle(artwork.id, emoji)}
                  />
                </div>

                <div className="mt-3">
                  {isMine ? (
                    <p className="text-center text-[11.5px] text-stone">내 작품에는 투표할 수 없어요</p>
                  ) : (
                    <Button
                      full
                      size="md"
                      variant={voted ? 'primary' : myVoteId ? 'outline' : 'accent'}
                      onClick={() => void onVote(artwork.id)}
                    >
                      {voted ? <Check size={15} /> : <Trophy size={14} />}
                      {voted ? '이 작품에 투표했어요' : myVoteId ? '이 작품으로 표 옮기기' : '이 작품에 투표'}
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Lightbox
        artwork={artworks.find((item) => item.id === lightbox) ?? null}
        index={artworks.findIndex((item) => item.id === lightbox)}
        reactions={lightbox ? reactionMap.get(lightbox) : undefined}
        votes={lightbox ? votes.filter((vote) => vote.artworkId === lightbox).length : 0}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}

function ReactionRow({
  counts,
  mine,
  disabled,
  onToggle,
}: {
  counts: Record<EmojiKey, number>;
  mine: Set<EmojiKey>;
  disabled?: boolean;
  onToggle: (emoji: EmojiKey) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {EMOJIS.map((meta) => {
        const active = mine.has(meta.key);
        return (
          <button
            key={meta.key}
            type="button"
            disabled={disabled}
            onClick={() => onToggle(meta.key)}
            aria-pressed={active}
            className={cx(
              'flex flex-col items-center gap-1 rounded-xl border py-2 transition-all',
              active ? 'border-accent/60 bg-accent-soft' : 'border-line bg-white/[0.04]',
              !disabled && 'active:scale-95 hover:border-accent/40',
              disabled && 'opacity-50',
            )}
          >
            <span className={cx('text-[17px] leading-none', active && 'anim-pop')}>{meta.char}</span>
            <span className={cx('text-[10px] font-medium', active ? 'text-accent' : 'text-stone')}>
              {meta.label}
            </span>
            <span className={cx('text-[10px] tabular', active ? 'text-accent' : 'text-stone-light')}>
              {counts[meta.key] ?? 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}
