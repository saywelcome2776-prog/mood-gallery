import { Crown, Flame, HeartHandshake, PenLine, Sparkles, Trophy } from 'lucide-react';
import type { AwardEntry, AwardResults } from '../lib/types';
import { cx } from './ui';

const PLACES = [
  { place: 3, label: '3위', height: 'h-14', tone: 'bg-[#4a3f2f]' },
  { place: 2, label: '2위', height: 'h-20', tone: 'bg-[#59503c]' },
  { place: 1, label: '1위', height: 'h-28', tone: 'bg-[#6d5a2c]' },
];

function PlaceCard({
  entry,
  place,
  revealed,
  variant,
}: {
  entry: AwardEntry | null;
  place: number;
  revealed: boolean;
  variant: 'host' | 'participant';
}) {
  const meta = PLACES.find((item) => item.place === place)!;
  const isFirst = place === 1;
  const imageSize = variant === 'host' ? 'max-w-[230px]' : 'max-w-[150px]';

  return (
    <div className="flex flex-col items-center justify-end gap-3">
      <div className={cx('w-full', imageSize, 'mx-auto')}>
        {revealed && entry ? (
          <div className={cx('anim-pop', isFirst && 'relative')}>
            {isFirst ? (
              <div className="anim-glow pointer-events-none absolute -inset-6 rounded-full bg-[#c1902f]/25 blur-2xl" />
            ) : null}
            <div className="relative bg-[#f7f4ee] p-2 shadow-[0_24px_50px_-30px_rgba(0,0,0,0.9)]">
              <img
                src={entry.artwork.imageData}
                alt={entry.artwork.caption || `${entry.artwork.nickname}의 작품`}
                className="block h-auto w-full select-none"
                draggable={false}
              />
            </div>
          </div>
        ) : (
          <div
            className={cx(
              'flex aspect-square w-full items-center justify-center rounded-sm border border-dashed border-white/15 bg-white/[0.03]',
              revealed && 'anim-pop',
            )}
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-paper/25">
              {revealed ? '수상자 없음' : '???'}
            </span>
          </div>
        )}
      </div>

      <div className="min-h-[54px] text-center">
        {revealed && entry ? (
          <div className="anim-up">
            <p className={cx('text-[14px] font-semibold leading-snug', isFirst ? 'text-[#f0d79a]' : 'text-paper/90')}>
              {entry.artwork.caption || '제목 없음'}
            </p>
            <p className="mt-1 text-[11.5px] text-paper/50">
              {entry.artwork.nickname} · {entry.votes}표 · 반응 {entry.totalReactions}
            </p>
          </div>
        ) : (
          <p className="text-[12px] text-paper/25">{revealed ? '—' : `${meta.label} 발표 전`}</p>
        )}
      </div>

      <div
        className={cx(
          'flex w-full items-center justify-center rounded-t-md transition-all duration-500',
          revealed ? meta.tone : 'bg-white/[0.04]',
          revealed ? meta.height : 'h-10',
        )}
      >
        <span
          className={cx(
            'font-mono text-[13px] tracking-[0.2em]',
            isFirst && revealed ? 'text-[#f0d79a]' : 'text-paper/45',
          )}
        >
          {meta.label}
        </span>
      </div>
    </div>
  );
}

function SpecialCard({
  icon: Icon,
  title,
  entry,
  revealed,
  variant,
}: {
  icon: typeof Trophy;
  title: string;
  entry: AwardEntry | null;
  revealed: boolean;
  variant: 'host' | 'participant';
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
      <div className="flex items-center gap-2 text-[#e2c583]">
        <Icon size={14} />
        <p className="text-[12px] font-semibold tracking-tight">{title}</p>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded bg-[#f7f4ee] p-1">
          {revealed && entry ? (
            <img
              src={entry.artwork.imageData}
              alt=""
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="text-[11px] text-ink/25">?</span>
            </div>
          )}
        </div>
        <div className="min-w-0">
          {revealed && entry ? (
            <div className="anim-up">
              <p className={cx('truncate font-semibold text-paper/90', variant === 'host' ? 'text-[13.5px]' : 'text-[12.5px]')}>
                {entry.artwork.caption || '제목 없음'}
              </p>
              <p className="mt-0.5 truncate text-[11.5px] text-paper/45">{entry.artwork.nickname}</p>
            </div>
          ) : (
            <p className="text-[11.5px] text-paper/30">{revealed ? '해당 작품 없음' : '발표 전'}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function AwardsStage({
  awards,
  revealStage,
  round,
  variant,
  hasArtworks,
}: {
  awards: AwardResults;
  revealStage: number;
  round: number;
  variant: 'host' | 'participant';
  hasArtworks: boolean;
}) {
  const host = variant === 'host';
  const specials = [
    { icon: HeartHandshake, title: '🏆 현실공감상', entry: awards.specials.relate },
    { icon: PenLine, title: '✍️ 베스트 네이밍상', entry: awards.specials.naming },
    { icon: Flame, title: '🎨 올해의 피카소상', entry: awards.specials.picasso },
  ];

  return (
    <div className="night-wall min-h-full text-paper">
      <div className={cx('mx-auto w-full', host ? 'max-w-[1180px] px-8 pb-28 pt-10' : 'max-w-md px-5 py-7')}>
        <div className="flex items-center justify-between gap-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.3em] text-paper/40">
            Round {round} · Awards
          </p>
          <p className="inline-flex items-center gap-1.5 text-[11px] text-[#e2c583]">
            <Sparkles size={12} /> 마음 전시회
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between gap-6">
          <div>
            <h1 className={cx('font-semibold leading-none tracking-[-0.04em]', host ? 'text-[clamp(34px,4.4vw,52px)]' : 'text-[26px]')}>
              오늘의 시상식
            </h1>
            <p className={cx('mt-3 text-paper/45', host ? 'text-[14px]' : 'text-[12.5px]')}>
              투표 {awards.totalVotes}표 · 반응 {awards.totalReactions}개
              {awards.ranked.length > 0 ? ` · 작품 ${awards.ranked.length}점` : ''}
            </p>
          </div>
          <Crown size={host ? 44 : 30} className="shrink-0 text-[#e2c583]/40" strokeWidth={1.2} />
        </div>

        {!hasArtworks ? (
          <div className="mt-16 text-center">
            <p className="text-[15px] text-paper/60">아직 걸린 작품이 없어요.</p>
            <p className="mt-2 text-[13px] text-paper/35">참여자들이 출품하면 여기에 순위가 나타납니다.</p>
          </div>
        ) : (
          <>
            <div className={cx('mt-8 grid items-end gap-3 sm:gap-5', host ? 'grid-cols-3' : 'grid-cols-3')}>
              {[3, 2, 1].map((place) => (
                <PlaceCard
                  key={place}
                  place={place}
                  entry={awards.place[place - 1] ?? null}
                  revealed={revealStage >= 4 - place}
                  variant={variant}
                />
              ))}
            </div>

            <div className="mt-8 h-px w-full bg-white/10" />

            <div className="mt-6">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.28em] text-paper/35">Special Awards</p>
              <div className={cx('mt-3 grid gap-2.5', host ? 'grid-cols-3' : 'grid-cols-1')}>
                {specials.map((item) => (
                  <SpecialCard
                    key={item.title}
                    icon={item.icon}
                    title={item.title}
                    entry={item.entry}
                    revealed={revealStage >= 4}
                    variant={variant}
                  />
                ))}
              </div>
            </div>

            {revealStage < 4 ? (
              <p className={cx('mt-8 text-center text-paper/30', host ? 'text-[12.5px]' : 'text-[11.5px]')}>
                {revealStage === 0
                  ? '무대에서 ‘다음 단계’를 누르면 3위부터 차례로 공개됩니다.'
                  : '조금만 기다려 주세요 — 다음 수상자를 준비하고 있어요.'}
              </p>
            ) : (
              <p className={cx('mt-8 text-center text-[#e2c583]/70', host ? 'text-[13px]' : 'text-[11.5px]')}>
                수고하셨습니다. 오늘의 마음이 여기 다 걸렸어요.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
