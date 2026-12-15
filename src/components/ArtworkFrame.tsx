import { EMOJIS, type Artwork, type EmojiKey } from '../lib/types';
import { cx } from './ui';

export interface ArtworkFrameProps {
  artwork: Artwork;
  index: number;
  reactions: Record<EmojiKey, number>;
  votes?: number;
  isMine?: boolean;
  onClick?: () => void;
  highlight?: boolean;
  className?: string;
}

/** 갤러리 벽에 걸린 액자 하나. 캡션은 미술관 명패처럼 아래에 붙습니다. */
export function ArtworkFrame({
  artwork,
  index,
  reactions,
  votes = 0,
  isMine,
  onClick,
  highlight,
  className,
}: ArtworkFrameProps) {
  const totalReactions = reactions.relate + reactions.cheer + reactions.fire + reactions.clap;
  const interactive = Boolean(onClick);

  return (
    <div className={cx('group text-left', className)}>
      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        onClick={onClick}
        onKeyDown={(event) => {
          if (!interactive) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onClick?.();
          }
        }}
        className={cx(
          'frame-mat relative p-[10px] sm:p-3',
          interactive && 'frame-mat-hover cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50',
          highlight && 'ring-2 ring-accent/60',
        )}
      >
        <div className="relative aspect-square overflow-hidden bg-[#fffdf9]">
          <img
            src={artwork.imageData}
            alt={artwork.caption ? `${artwork.nickname}의 작품 — ${artwork.caption}` : `${artwork.nickname}의 작품`}
            className="h-full w-full select-none object-contain"
            draggable={false}
            loading="lazy"
          />
        </div>
        {isMine ? (
          <span className="absolute right-1.5 top-1.5 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-semibold text-paper">
            내 작품
          </span>
        ) : null}
      </div>

      <div className="placard mt-2.5 flex items-start justify-between gap-3 pt-2">
        <div className="min-w-0">
          <p className="label text-[10px]">No. {String(index + 1).padStart(2, '0')}</p>
          <p className="mt-1 truncate text-[14px] font-semibold leading-snug tracking-[-0.01em] text-ink">
            {artwork.caption || '제목 없음'}
          </p>
          <p className="mt-0.5 truncate text-[12px] text-stone">{artwork.nickname}</p>
        </div>
        <div className="shrink-0 text-right">
          {votes > 0 ? (
            <p className="text-[13px] font-semibold tabular text-ink">
              {votes}
              <span className="ml-0.5 text-[11px] font-medium text-stone">표</span>
            </p>
          ) : null}
          {totalReactions > 0 ? (
            <div className="mt-1 flex items-center justify-end gap-1.5 text-[11px] text-stone">
              {EMOJIS.map((meta) =>
                reactions[meta.key] > 0 ? (
                  <span key={meta.key} className="tabular">
                    {meta.char}
                    {reactions[meta.key]}
                  </span>
                ) : null,
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** 아직 제출 전인 참여자의 빈 액자 */
export function PendingFrame({
  nickname,
  caption = '그리는 중',
  index,
}: {
  nickname: string;
  caption?: string;
  index: number;
}) {
  return (
    <div>
      <div className="frame-mat relative p-[10px] sm:p-3">
        <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-[#fffdf9]">
          <div className="absolute inset-3 border border-dashed border-line" />
          <div className="relative flex flex-col items-center gap-2 text-stone">
            <div className="flex gap-1">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="anim-pulse-dot h-1.5 w-1.5 rounded-full bg-stone-light"
                  style={{ animationDelay: `${i * 220}ms` }}
                />
              ))}
            </div>
            <span className="text-[12px] font-medium">{caption}...</span>
          </div>
        </div>
      </div>
      <div className="placard mt-2.5 pt-2">
        <p className="label text-[10px]">No. {String(index + 1).padStart(2, '0')}</p>
        <p className="mt-1 text-[14px] font-semibold text-stone-light">아직 걸리지 않은 액자</p>
        <p className="mt-0.5 truncate text-[12px] text-stone">{nickname}</p>
      </div>
    </div>
  );
}
