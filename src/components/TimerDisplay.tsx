import { Clock } from 'lucide-react';
import { formatClock } from '../lib/utils';
import { cx } from './ui';

export function TimerDisplay({
  remaining,
  total,
  size = 'lg',
  tone = 'light',
  label,
}: {
  remaining: number | null;
  total: number;
  size?: 'sm' | 'lg' | 'hero';
  tone?: 'light' | 'dark';
  label?: string;
}) {
  const done = remaining !== null && remaining <= 0;
  const urgent = remaining !== null && remaining > 0 && remaining <= 10_000;
  const progress = remaining === null || total <= 0 ? 0 : Math.max(0, Math.min(1, remaining / (total * 1000)));

  if (size === 'sm') {
    return (
      <span
        className={cx(
          'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 font-mono text-[13px] tabular',
          tone === 'dark'
            ? 'border-white/20 bg-white/10 text-paper'
            : urgent || done
              ? 'border-gold/50 bg-[#3a2a0a] text-gold'
              : 'border-line bg-surface text-ink',
        )}
      >
        <Clock size={13} className={done ? 'opacity-70' : undefined} />
        {remaining === null ? '--:--' : formatClock(remaining)}
      </span>
    );
  }

  return (
    <div className={cx('flex flex-col items-center', size === 'hero' ? 'gap-3' : 'gap-2')}>
      {label ? <p className={cx('label', tone === 'dark' && 'text-paper/50')}>{label}</p> : null}
      <div
        className={cx(
          'font-mono font-medium leading-none tabular transition-colors duration-300',
          size === 'hero' ? 'text-[clamp(72px,14vw,190px)]' : 'text-[clamp(44px,7vw,84px)]',
          done
            ? 'text-gold'
            : urgent
              ? 'text-gold anim-blink'
              : tone === 'dark'
                ? 'text-paper'
                : 'text-ink',
        )}
      >
        {remaining === null ? '--:--' : formatClock(remaining)}
      </div>
      <div
        className={cx(
          'overflow-hidden rounded-full',
          size === 'hero' ? 'h-[6px] w-full max-w-[520px]' : 'h-[3px] w-full',
          tone === 'dark' ? 'bg-white/15' : 'bg-line',
        )}
      >
        <div
          className={cx('h-full rounded-full transition-[width] duration-200 ease-linear', done ? 'bg-gold' : urgent ? 'bg-gold' : 'bg-ink/75')}
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      {done ? (
        <p className={cx('text-[13px] font-semibold text-gold', tone === 'dark' && 'text-[#fde047]')}>
          시간 종료 — 마무리해 주세요
        </p>
      ) : null}
    </div>
  );
}
