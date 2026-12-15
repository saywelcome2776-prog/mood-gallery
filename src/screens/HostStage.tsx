import * as React from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  Loader2,
  Maximize2,
  MoreHorizontal,
  Play,
  Power,
  RotateCcw,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { computeAwards, countReactionsByArtwork } from '../lib/awards';
import { useBackend } from '../lib/BackendContext';
import { explainFirestoreError } from '../lib/errors';
import { navigate, joinUrl } from '../lib/router';
import { EMOJIS, TOPIC_PRESETS, type Artwork, type EmojiKey, type Phase, type PresetKey, type RoomState } from '../lib/types';
import { hashPin, normalizeCaption, normalizeCode } from '../lib/utils';
import { useRoom } from '../hooks/useRoom';
import { useRemaining } from '../hooks/useNow';
import { ArtworkFrame, PendingFrame } from '../components/ArtworkFrame';
import { AwardsStage } from '../components/AwardsStage';
import { BigQR, InvitePanel, useCopy } from '../components/Qr';
import { TimerDisplay } from '../components/TimerDisplay';
import { Badge, Button, cx, Field, IconButton, Input, Modal, Toast } from '../components/ui';
import { LogoMark } from './Landing';

const PHASES: Array<{ key: Phase; label: string }> = [
  { key: 'lobby', label: '대기실' },
  { key: 'drawing', label: '그리기' },
  { key: 'gallery', label: '감상·투표' },
  { key: 'awards', label: '시상식' },
];

const REVEAL_LABELS = ['3위 발표', '2위 발표', '1위 발표', '특별상 발표'];

export function HostStage({ code }: { code: string }) {
  const backend = useBackend();
  const state = useRoom(backend, code);
  const { room, participants, artworks, votes, reactions, loading, error } = state;

  const [busy, setBusy] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [toastError, setToastError] = React.useState(false);
  const [qrOpen, setQrOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [roundOpen, setRoundOpen] = React.useState(false);
  const [closeOpen, setCloseOpen] = React.useState(false);
  const [lightbox, setLightbox] = React.useState<string | null>(null);
  const [sortMode, setSortMode] = React.useState<'time' | 'votes'>('time');

  const isHost = Boolean(room) && room?.hostUid === backend.uid;
  const canControl = isHost || (!room?.hostUid && backend.mode === 'demo');
  const phase: Phase = room?.phase ?? 'lobby';
  const remaining = useRemaining(room?.timerEndsAt ?? null);
  const awards = React.useMemo(() => computeAwards(artworks, votes, reactions), [artworks, votes, reactions]);
  const reactionMap = React.useMemo(() => countReactionsByArtwork(reactions), [reactions]);
  const voteMap = React.useMemo(() => {
    const map = new Map<string, number>();
    votes.forEach((vote) => map.set(vote.artworkId, (map.get(vote.artworkId) ?? 0) + 1));
    return map;
  }, [votes]);

  React.useEffect(() => {
    const id = window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    return () => window.cancelAnimationFrame(id);
  }, [phase]);

  const showToast = React.useCallback((message: string, isError = false) => {
    setToast(message);
    setToastError(isError);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  async function advance() {
    if (!room || busy || !canControl) return;
    setBusy(true);
    try {
      if (room.phase === 'lobby') {
        await backend.updateRoom(code, {
          phase: 'drawing',
          timerEndsAt: Date.now() + room.timerSeconds * 1000,
          phaseStartedAt: Date.now(),
        });
      } else if (room.phase === 'drawing') {
        await backend.updateRoom(code, { phase: 'gallery', timerEndsAt: null, phaseStartedAt: Date.now() });
      } else if (room.phase === 'gallery') {
        await backend.updateRoom(code, { phase: 'awards', revealStage: 0, phaseStartedAt: Date.now() });
      } else {
        await backend.updateRoom(code, { revealStage: Math.min(4, room.revealStage + 1) });
      }
    } catch (e) {
      showToast(explainFirestoreError(e), true);
    } finally {
      setBusy(false);
    }
  }

  async function handleClearRoom(pinValue: string): Promise<boolean> {
    if (!room) return false;
    const digest = await hashPin(pinValue);
    if (digest !== room.hostPinHash) return false;
    await backend.clearRoom(code);
    navigate('');
    return true;
  }

  if (loading && !room) {
    return <CenterNote title="무대를 여는 중" body="잠시만 기다려 주세요." />;
  }

  if (!room) {
    return (
      <CenterNote
        title="이 무대는 닫혔어요"
        body={error ?? '방이 종료되었거나 주소가 올바르지 않습니다. 새 무대로 다시 시작해 주세요.'}
        action={
          <Button onClick={() => navigate('')} variant="primary">
            새 무대 열기
          </Button>
        }
      />
    );
  }

  if (phase === 'awards') {
    return (
      <>
        <div className="relative min-h-full">
          <AwardsStage
            awards={awards}
            revealStage={room.revealStage}
            round={room.round}
            variant="host"
            hasArtworks={artworks.length > 0}
          />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-end justify-between gap-4 p-5">
            <div className="pointer-events-auto flex items-center gap-2">
              <span className="rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 font-mono text-[12px] tracking-[0.2em] text-paper/70">
                {room.code}
              </span>
              <span className="hidden text-[11.5px] text-paper/35 sm:inline">Round {room.round}</span>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <Button variant="dark" size="sm" onClick={() => setCloseOpen(true)}>
                <Power size={13} /> 방 종료
              </Button>
              <Button variant="dark" size="sm" onClick={() => setRoundOpen(true)} disabled={!canControl}>
                <RotateCcw size={13} /> 새 라운드
              </Button>
              {room.revealStage >= 4 ? (
                <Button variant="accent" size="md" onClick={() => setRoundOpen(true)} disabled={!canControl}>
                  <RotateCcw size={15} /> 새 라운드 시작
                </Button>
              ) : (
                <Button variant="accent" size="md" onClick={advance} disabled={busy || !canControl}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Trophy size={15} />}
                  {REVEAL_LABELS[room.revealStage] ?? '다음'}
                </Button>
              )}
            </div>
          </div>
        </div>
        <PinModal open={closeOpen} onClose={() => setCloseOpen(false)} onSubmit={handleClearRoom} />
        <NewRoundModal
          open={roundOpen}
          onClose={() => setRoundOpen(false)}
          round={room.round + 1}
          defaultPreset={room.presetKey}
          defaultTimer={room.timerSeconds}
          onSubmit={async (options) => {
            if (!canControl) return;
            try {
              await backend.resetRound(code, room.round + 1, options);
              setRoundOpen(false);
              setSortMode('time');
              showToast(`라운드 ${room.round + 1} 준비 완료 — 주제: ${options.topic}`);
            } catch (e) {
              showToast(explainFirestoreError(e), true);
            }
          }}
        />
        <Toast message={toast} tone={toastError ? 'error' : 'info'} />
      </>
    );
  }

  return (
    <div className="wall-texture flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <LogoMark className="h-8 w-8" />
            <div className="hidden leading-tight sm:block">
              <p className="text-[13px] font-semibold tracking-[-0.01em]">마음 전시회</p>
              <p className="text-[9.5px] uppercase tracking-[0.22em] text-stone">Host Stage</p>
            </div>
          </div>

          <div className="mx-1 hidden h-7 w-px bg-line sm:block" />

          <button
            onClick={() => setQrOpen(true)}
            className="group flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 transition-colors hover:border-accent/50"
            title="QR 크게 보기"
          >
            <span className="font-mono text-[17px] font-medium tracking-[0.22em] text-ink">{room.code}</span>
            <Maximize2 size={12} className="text-stone group-hover:text-ink" />
          </button>

          <div className="ml-1 hidden items-center gap-1.5 text-[11.5px] text-stone lg:flex">
            <Users size={13} />
            {participants.length}명
            <span className="mx-1 h-3 w-px bg-line" />
            작품 {artworks.length}
          </div>

          <nav className="mx-auto hidden items-center gap-1 rounded-full border border-line bg-white/[0.04] p-1 md:flex">
            {PHASES.map((item, index) => {
              const activeIndex = PHASES.findIndex((p) => p.key === phase);
              const done = index < activeIndex;
              const active = item.key === phase;
              return (
                <span
                  key={item.key}
                  className={cx(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
                    active ? 'bg-ink text-paper' : done ? 'text-ink-soft' : 'text-stone-light',
                  )}
                >
                  {done ? <Check size={11} /> : <span className="font-mono text-[10px] opacity-70">{index + 1}</span>}
                  {item.label}
                </span>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            {phase === 'drawing' ? <TimerDisplay remaining={remaining} total={room.timerSeconds} size="sm" /> : null}
            <Button size="sm" onClick={advance} disabled={busy || !canControl} className="whitespace-nowrap">
              {busy ? <Loader2 size={14} className="animate-spin" /> : phase === 'lobby' ? <Play size={13} /> : <ArrowRight size={13} />}
              {phase === 'lobby' ? '그리기 시작' : phase === 'drawing' ? '그리기 마감' : '시상식으로'}
            </Button>
            <IconButton label="방 종료 · 데이터 비우기" onClick={() => setCloseOpen(true)} title="방 종료 · 데이터 비우기">
              <Power size={15} />
            </IconButton>
            <div className="relative">
              <IconButton label="무대 메뉴" onClick={() => setMenuOpen((open) => !open)}>
                <MoreHorizontal size={17} />
              </IconButton>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-line bg-paper py-1.5 shadow-xl">
                    <MenuItem
                      icon={<Eye size={14} />}
                      onClick={() => {
                        setMenuOpen(false);
                        setQrOpen(true);
                      }}
                    >
                      QR 크게 보기
                    </MenuItem>
                    <MenuItem
                      icon={<RotateCcw size={14} />}
                      onClick={() => {
                        setMenuOpen(false);
                        setRoundOpen(true);
                      }}
                    >
                      새 라운드 시작
                    </MenuItem>
                    <div className="my-1 h-px bg-line-soft" />
                    <MenuItem
                      icon={<Power size={14} />}
                      danger
                      onClick={() => {
                        setMenuOpen(false);
                        setCloseOpen(true);
                      }}
                    >
                      방 종료 · 데이터 비우기
                    </MenuItem>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {!canControl ? (
          <div className="border-t border-line-soft bg-wall/60 px-6 py-2 text-center text-[11.5px] text-stone">
            관전 모드 · 이 무대의 강사 계정으로 열지 않아 제어 버튼이 잠겨 있어요.
          </div>
        ) : null}
        {backend.mode === 'demo' ? (
          <div className="border-t border-[#1e3a5f] bg-[#0d2740] px-6 py-1.5 text-center text-[11px] text-[#93c5fd]">
            데모 모드 · 이 브라우저 안에서만 동기화됩니다
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        {phase === 'lobby' ? (
          <LobbyView room={room} participants={participants} onShowQr={() => setQrOpen(true)} />
        ) : null}

        {phase === 'drawing' ? (
          <DrawingView
            room={room}
            state={state}
            remaining={remaining}
            reactionMap={reactionMap}
            voteMap={voteMap}
            onOpen={setLightbox}
          />
        ) : null}

        {phase === 'gallery' ? (
          <GalleryView
            room={room}
            state={state}
            reactionMap={reactionMap}
            voteMap={voteMap}
            sortMode={sortMode}
            onSort={setSortMode}
            onOpen={setLightbox}
          />
        ) : null}
      </main>

      <Modal open={qrOpen} onClose={() => setQrOpen(false)} title="참여자 입장" subtitle="프로젝터에 이 화면을 띄워 주세요">
        <div className="px-6 pb-8 pt-2">
          <BigQR code={room.code} />
        </div>
      </Modal>

      <Lightbox
        artwork={artworks.find((item) => item.id === lightbox) ?? null}
        index={artworks.findIndex((item) => item.id === lightbox)}
        reactions={lightbox ? reactionMap.get(lightbox) : undefined}
        votes={lightbox ? voteMap.get(lightbox) ?? 0 : 0}
        onClose={() => setLightbox(null)}
      />

      <NewRoundModal
        open={roundOpen}
        onClose={() => setRoundOpen(false)}
        round={room.round + 1}
        defaultPreset={room.presetKey}
        defaultTimer={room.timerSeconds}
        onSubmit={async (options) => {
          if (!canControl) return;
          try {
            await backend.resetRound(code, room.round + 1, options);
            setRoundOpen(false);
            setSortMode('time');
            showToast(`라운드 ${room.round + 1} 준비 완료 — 주제: ${options.topic}`);
          } catch (e) {
            showToast(explainFirestoreError(e), true);
          }
        }}
      />

      <PinModal open={closeOpen} onClose={() => setCloseOpen(false)} onSubmit={handleClearRoom} />

      <Toast message={toast} tone={toastError ? 'error' : 'info'} />
    </div>
  );
}

function MenuItem({
  children,
  icon,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] transition-colors',
        danger ? 'text-[#fca5a5] hover:bg-[#3b122b]' : 'text-ink-soft hover:bg-white/[0.06] hover:text-ink',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function CenterNote({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="wall-texture flex min-h-full items-center justify-center px-6">
      <div className="max-w-sm text-center">
        <p className="label">Mood Gallery</p>
        <h1 className="mt-3 text-[24px] font-semibold tracking-[-0.02em]">{title}</h1>
        <p className="mt-3 text-[13.5px] leading-relaxed text-stone">{body}</p>
        <div className="mt-6 flex justify-center">{action}</div>
      </div>
    </div>
  );
}

/* ---------------------------------- Lobby --------------------------------- */

function LobbyView({
  room,
  participants,
  onShowQr,
}: {
  room: NonNullable<RoomState['room']>;
  participants: RoomState['participants'];
  onShowQr: () => void;
}) {
  const { copied, copy } = useCopy();
  const preset = TOPIC_PRESETS.find((p) => p.key === room.presetKey);
  const sample = preset?.sample ?? '예: 카페인 수혈 시급';

  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 py-7 sm:px-8 sm:py-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
        <div className="anim-up">
          <div className="flex items-center gap-2">
            <Badge tone="dark">Round {room.round}</Badge>
            <Badge>{room.timerSeconds}초</Badge>
          </div>

          <p className="label mt-6">오늘의 주제</p>
          <h1 className="mt-2 text-[clamp(32px,5.2vw,60px)] font-semibold leading-[1.02] tracking-[-0.045em]">
            {room.topic}
          </h1>
            <p className="mt-4 max-w-[520px] text-[14px] leading-relaxed text-ink-soft">
            지금 내 기분을 한 장으로 그려 주세요. 그림을 다 그리면{' '}
            <span className="font-semibold text-ink">한 줄 제목</span>을 붙입니다. —{' '}
            <span className="text-stone">{sample}</span>
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onShowQr}>
              <Maximize2 size={14} /> QR 크게 보기
            </Button>
            <Button variant="ghost" size="sm" onClick={() => copy(joinUrl(room.code))}>
              <Copy size={14} /> 입장 링크 복사
            </Button>
            {copied ? <span className="text-[11.5px] text-accent">복사했어요</span> : null}
          </div>

          <div className="mt-10 rounded-2xl border border-line bg-white/[0.03] p-5">
            <p className="label">이렇게 진행돼요</p>
            <ol className="mt-3 space-y-2.5 text-[13px] text-ink-soft">
              <li className="flex gap-3">
                <span className="font-mono text-[11px] text-stone-light">01</span>
                스마트폰으로 QR을 찍거나 방 코드 <span className="font-mono tracking-widest text-ink">{room.code}</span> 를 입력해 입장
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-[11px] text-stone-light">02</span>
                <span>
                  <span className="font-semibold text-ink">그리기 시작</span>을 누르면 {room.timerSeconds}초 타이머가 돌아갑니다
                </span>
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-[11px] text-stone-light">03</span>
                마감 후엔 작품을 감상하며 이모지 반응과 한 표씩 투표
              </li>
              <li className="flex gap-3">
                <span className="font-mono text-[11px] text-stone-light">04</span>
                3위부터 차례로, 오늘의 피카소까지
              </li>
            </ol>
          </div>
        </div>

        <aside className="anim-up delay-2 flex flex-col gap-6">
          <div className="rounded-2xl border border-line bg-surface/80 p-5">
            <InvitePanel code={room.code} />
          </div>

          <div className="rounded-2xl border border-line bg-surface/60 p-5">
            <div className="flex items-baseline justify-between">
              <p className="label label-ink">입장한 사람</p>
              <p className="text-[13px] font-semibold tabular">
                {participants.length}
                <span className="ml-1 text-[11px] font-medium text-stone">명</span>
              </p>
            </div>
            <div className="mt-3 flex min-h-[64px] flex-wrap gap-1.5">
              {participants.length === 0 ? (
                <p className="text-[12.5px] leading-relaxed text-stone">
                  아직 아무도 없어요. QR을 띄우고 잠시 기다려 주세요.
                </p>
              ) : (
                participants.map((participant, index) => (
                  <span
                    key={participant.id}
                    className="anim-up inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.06] px-2.5 py-1 text-[12px] text-ink-soft"
                    style={{ animationDelay: `${Math.min(index * 40, 400)}ms` }}
                  >
                    <span className="pin-dot text-[#16a34a]" />
                    {participant.nickname}
                  </span>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* --------------------------------- Drawing -------------------------------- */

function SubmissionBar({ done, total }: { done: number; total: number }) {
  const ratio = total === 0 ? 0 : Math.min(1, done / total);
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 w-32 overflow-hidden rounded-full bg-line sm:w-48">
        <div
          className="h-full rounded-full bg-ink transition-[width] duration-500"
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
      <p className="text-[12px] tabular text-stone">
        제출 <span className="font-semibold text-ink">{done}</span> / {total}
      </p>
    </div>
  );
}

function DrawingView({
  room,
  state,
  remaining,
  reactionMap,
  voteMap,
  onOpen,
}: {
  room: NonNullable<RoomState['room']>;
  state: RoomState;
  remaining: number | null;
  reactionMap: Map<string, Record<EmojiKey, number>>;
  voteMap: Map<string, number>;
  onOpen: (id: string) => void;
}) {
  const submittedIds = new Set(state.artworks.map((artwork) => artwork.participantId));
  const pending = state.participants.filter((participant) => !submittedIds.has(participant.id));
  const total = state.participants.length;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="label">Round {room.round} · 그리는 중</p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{room.topic}</h2>
        </div>
        <div className="flex items-center gap-6">
          <SubmissionBar done={state.artworks.length} total={total} />
          <TimerDisplay remaining={remaining} total={room.timerSeconds} size="lg" />
        </div>
      </div>

      {total === 0 ? (
        <EmptyWall text="아직 입장한 참여자가 없어요. QR로 입장을 안내해 주세요." />
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {state.artworks.map((artwork, index) => (
            <div key={artwork.id} className="anim-up">
              <ArtworkFrame
                artwork={artwork}
                index={index}
                reactions={reactionMap.get(artwork.id) ?? { relate: 0, cheer: 0, fire: 0, clap: 0 }}
                votes={voteMap.get(artwork.id) ?? 0}
                onClick={() => onOpen(artwork.id)}
              />
            </div>
          ))}
          {pending.map((participant, index) => (
            <PendingFrame
              key={participant.id}
              nickname={participant.nickname}
              index={state.artworks.length + index}
              caption="그리는 중"
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Gallery -------------------------------- */

function GalleryView({
  room,
  state,
  reactionMap,
  voteMap,
  sortMode,
  onSort,
  onOpen,
}: {
  room: NonNullable<RoomState['room']>;
  state: RoomState;
  reactionMap: Map<string, Record<EmojiKey, number>>;
  voteMap: Map<string, number>;
  sortMode: 'time' | 'votes';
  onSort: (mode: 'time' | 'votes') => void;
  onOpen: (id: string) => void;
}) {
  const ordered = React.useMemo(() => {
    const list = [...state.artworks];
    if (sortMode === 'votes') {
      list.sort((a, b) => (voteMap.get(b.id) ?? 0) - (voteMap.get(a.id) ?? 0) || a.createdAt - b.createdAt);
    }
    return list;
  }, [state.artworks, sortMode, voteMap]);

  const voterCount = new Set(state.votes.map((vote) => vote.voterId)).size;
  const totalVoters = state.participants.length;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">Round {room.round} · 감상과 투표</p>
          <h2 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">갤러리에 {state.artworks.length}점이 걸렸어요</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-[12px] text-stone">
            <span className="tabular">
              투표 <span className="font-semibold text-ink">{voterCount}</span> / {totalVoters}
            </span>
            <span className="h-3 w-px bg-line" />
            <span className="tabular">
              반응 <span className="font-semibold text-ink">{state.reactions.length}</span>
            </span>
          </div>
          <div className="flex items-center rounded-full border border-line bg-white/[0.04] p-1">
            {(['time', 'votes'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => onSort(mode)}
                className={cx(
                  'rounded-full px-3 py-1 text-[12px] font-medium transition-colors',
                  sortMode === mode ? 'bg-ink text-paper' : 'text-stone hover:text-ink',
                )}
              >
                {mode === 'time' ? '출품순' : '득표순'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {state.participants.length > 0 ? (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent/80 transition-[width] duration-500"
            style={{ width: `${totalVoters === 0 ? 0 : (voterCount / totalVoters) * 100}%` }}
          />
        </div>
      ) : null}

      {state.artworks.length === 0 ? (
        <EmptyWall text="아직 걸린 작품이 없어요. 참여자들이 출품하면 실시간으로 걸립니다." />
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {ordered.map((artwork) => (
            <div key={artwork.id} className="anim-up">
              <ArtworkFrame
                artwork={artwork}
                index={state.artworks.findIndex((item) => item.id === artwork.id)}
                reactions={reactionMap.get(artwork.id) ?? { relate: 0, cheer: 0, fire: 0, clap: 0 }}
                votes={voteMap.get(artwork.id) ?? 0}
                onClick={() => onOpen(artwork.id)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyWall({ text }: { text: string }) {
  return (
    <div className="mt-10 flex min-h-[220px] items-center justify-center rounded-2xl border border-dashed border-line bg-white/[0.03] px-6 text-center">
      <p className="max-w-sm text-[13px] leading-relaxed text-stone">{text}</p>
    </div>
  );
}

/* -------------------------------- Lightbox -------------------------------- */

export function Lightbox({
  artwork,
  index,
  reactions,
  votes,
  onClose,
  captionAction,
}: {
  artwork: Artwork | null;
  index: number;
  reactions?: Record<EmojiKey, number>;
  votes: number;
  onClose: () => void;
  captionAction?: React.ReactNode;
}) {
  const { copied, copy } = useCopy();
  return (
    <Modal open={Boolean(artwork)} onClose={onClose} width="xl">
      {artwork ? (
        <div className="grid gap-0 md:grid-cols-[1.35fr_1fr]">
          <div className="relative flex items-center justify-center bg-wall p-4 sm:p-6">
            <button
              onClick={onClose}
              aria-label="닫기"
              className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink text-paper transition-colors hover:bg-ink-soft"
            >
              <X size={17} />
            </button>
            <div className="frame-mat max-h-[70vh] w-full p-3">
              <img
                src={artwork.imageData}
                alt={artwork.caption || `${artwork.nickname}의 작품`}
                className="mx-auto max-h-[62vh] w-auto max-w-full object-contain"
                draggable={false}
              />
            </div>
          </div>
          <div className="flex flex-col justify-between gap-6 p-6">
            <div>
              <p className="label">No. {String(index + 1).padStart(2, '0')}</p>
              <h3 className="mt-2 text-[24px] font-semibold leading-tight tracking-[-0.03em]">
                {artwork.caption || '제목 없음'}
              </h3>
              <p className="mt-1.5 text-[13px] text-stone">{artwork.nickname}</p>

              <div className="mt-6 flex items-baseline gap-2">
                <span className="font-mono text-[34px] font-medium tabular leading-none">{votes}</span>
                <span className="text-[12px] text-stone">표</span>
              </div>

              <div className="mt-5 space-y-2">
                {EMOJIS.map((meta) => (
                  <div key={meta.key} className="flex items-center justify-between text-[13px]">
                    <span className="text-ink-soft">
                      <span className="mr-1.5">{meta.char}</span>
                      {meta.label}
                    </span>
                    <span className="tabular font-semibold">{reactions?.[meta.key] ?? 0}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {captionAction}
              <Button variant="outline" size="sm" full onClick={() => copy(artwork.caption || '')}>
                <Copy size={13} /> 제목 복사
              </Button>
              {copied ? <p className="text-center text-[11px] text-accent">복사했어요</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/* ------------------------------ New round modal ---------------------------- */

export function NewRoundModal({
  open,
  onClose,
  round,
  defaultPreset,
  defaultTimer,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  round: number;
  defaultPreset: PresetKey;
  defaultTimer: number;
  onSubmit: (options: { presetKey: PresetKey; topic: string; timerSeconds: number }) => Promise<void>;
}) {
  const [presetKey, setPresetKey] = React.useState<PresetKey>(defaultPreset);
  const [customTopic, setCustomTopic] = React.useState('');
  const [timerSeconds, setTimerSeconds] = React.useState(defaultTimer);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setPresetKey(defaultPreset === 'custom' ? 'brain' : defaultPreset);
      setTimerSeconds(defaultTimer);
      setCustomTopic('');
    }
  }, [open, defaultPreset, defaultTimer]);

  const preset = TOPIC_PRESETS.find((item) => item.key === presetKey) ?? TOPIC_PRESETS[0];
  const topic = presetKey === 'custom' ? normalizeCaption(customTopic) : preset.topic;

  return (
    <Modal open={open} onClose={onClose} title={`라운드 ${round} 준비`} subtitle="입장한 참여자는 그대로 유지됩니다">
      <div className="space-y-4 px-6 pb-7 pt-3">
        <Field label="새 주제">
          <div className="grid grid-cols-2 gap-2">
            {TOPIC_PRESETS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setPresetKey(item.key)}
                className={cx(
                  'rounded-xl border px-3 py-2.5 text-left text-[12.5px] font-medium transition-colors',
                  presetKey === item.key ? 'border-accent/70 bg-accent-soft text-ink' : 'border-line bg-white/[0.03] text-stone hover:border-accent/40',
                )}
              >
                {item.key === 'custom' ? '직접 입력' : item.title}
              </button>
            ))}
          </div>
        </Field>

        {presetKey === 'custom' ? (
          <Input
            value={customTopic}
            onChange={(event) => setCustomTopic(event.target.value)}
            maxLength={40}
            placeholder="예: 오늘 나에게 필요한 것"
            aria-label="새 주제 직접 입력"
          />
        ) : null}

        <Field label="제한 시간">
          <div className="grid grid-cols-3 gap-2">
            {[60, 90, 120].map((seconds) => (
              <button
                key={seconds}
                type="button"
                onClick={() => setTimerSeconds(seconds)}
                className={cx(
                  'h-10 rounded-xl border text-[13px] font-semibold transition-colors',
                  timerSeconds === seconds ? 'border-ink bg-ink text-paper' : 'border-line bg-white/[0.03] text-ink-soft',
                )}
              >
                {seconds}초
              </button>
            ))}
          </div>
        </Field>

        <p className="text-[11.5px] text-stone">이전 라운드의 그림·투표·반응은 지워지고, 참여자는 그대로 남습니다.</p>

        <Button
          full
          size="lg"
          disabled={busy || !topic}
          onClick={async () => {
            setBusy(true);
            try {
              await onSubmit({ presetKey, topic, timerSeconds });
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <RotateCcw size={15} />}
          라운드 {round} 시작 준비
        </Button>
      </div>
    </Modal>
  );
}

/* -------------------------------- PIN modal ------------------------------- */

export function PinModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (pin: string) => Promise<boolean>;
}) {
  const [pin, setPin] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setPin('');
      setError(null);
    }
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="방 종료 · 데이터 비우기" subtitle="그림·닉네임·투표가 모두 삭제됩니다">
      <div className="space-y-4 px-6 pb-7 pt-3">
        <Field label="강사 비밀번호" hint="4자리">
          <Input
            value={pin}
            onChange={(event) => setPin(normalizeCode(event.target.value))}
            inputMode="numeric"
            maxLength={4}
            placeholder="0000"
            autoFocus
            className="text-center font-mono text-[22px] tracking-[0.4em]"
            onKeyDown={async (event) => {
              if (event.key !== 'Enter') return;
              setBusy(true);
              const ok = await onSubmit(pin);
              setBusy(false);
              if (!ok) setError('비밀번호가 맞지 않아요.');
            }}
          />
        </Field>
        {error ? <p className="text-[12.5px] font-medium text-[#fca5a5]">{error}</p> : null}
        <p className="text-[11.5px] leading-relaxed text-stone">
          수업이 끝나면 이 버튼으로 방을 정리하세요. 참여자 화면에는 종료 안내가 표시됩니다.
        </p>
        <Button
          variant="accent"
          full
          size="lg"
          disabled={busy || pin.length !== 4}
          onClick={async () => {
            setBusy(true);
            const ok = await onSubmit(pin);
            setBusy(false);
            if (!ok) setError('비밀번호가 맞지 않아요.');
          }}
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Power size={15} />}
          방 종료하고 데이터 지우기
        </Button>
      </div>
    </Modal>
  );
}
