import * as React from 'react';
import { X } from 'lucide-react';

export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'accent' | 'dark';
type ButtonSize = 'sm' | 'md' | 'lg';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink-soft active:scale-[0.985] shadow-[0_12px_26px_-16px_rgba(255,255,255,0.5)]',
  accent: 'bg-accent text-white hover:bg-[#e01a7f] active:scale-[0.985] shadow-[0_12px_28px_-14px_rgba(255,46,147,0.75)]',
  outline: 'bg-transparent text-ink border border-line hover:border-accent/50 hover:bg-white/[0.06]',
  ghost: 'bg-transparent text-stone hover:text-ink hover:bg-white/[0.06]',
  dark: 'bg-white/10 text-paper border border-white/25 hover:bg-white/20 backdrop-blur',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-4 text-[13px] gap-1.5',
  md: 'h-11 px-5 text-[14px] gap-2',
  lg: 'h-13 px-7 text-[15px] gap-2.5',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', full, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx(
        'inline-flex items-center justify-center rounded-full font-semibold tracking-[-0.01em] transition-all duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-paper',
        'disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100',
        VARIANTS[variant],
        SIZES[size],
        full && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export function IconButton({
  className,
  label,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition-colors hover:border-accent/50 hover:text-ink',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        'disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx('rounded-2xl border border-line bg-surface/90 backdrop-blur-sm', className)}
      {...rest}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'dark' | 'gold';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-wall/80 text-ink-soft border-line',
    accent: 'bg-accent-soft text-accent border-accent/25',
    dark: 'bg-ink text-paper border-ink',
    gold: 'bg-[#3a2a0a] text-[#fde047] border-[#6b5314]',
  } as const;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-tight',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('space-y-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="label label-ink">
          {label}
        </label>
        {hint ? <span className="text-[11px] text-stone-light">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cx(
          'h-12 w-full rounded-xl border border-line bg-surface px-4 text-[15px] text-ink placeholder:text-stone-light',
          'transition-colors focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/15',
          'disabled:opacity-50',
          className,
        )}
        {...rest}
      />
    );
  },
);

export function Modal({
  open,
  onClose,
  children,
  title,
  subtitle,
  width = 'md',
  dark = false,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  width?: 'sm' | 'md' | 'lg' | 'xl';
  dark?: boolean;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
      <div
        className="absolute inset-0 bg-ink/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title ?? '대화상자'}
        className={cx(
          'relative w-full overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl anim-up',
          'max-h-[92vh]',
          widths[width],
          dark ? 'bg-night text-paper border border-white/10' : 'bg-paper text-ink shadow-2xl',
        )}
      >
        {(title || subtitle) && (
          <div className={cx('flex items-start justify-between gap-4 px-6 pt-6', !subtitle && 'pb-1')}>
            <div>
              {title ? (
                <h2 className={cx('text-[19px] font-semibold tracking-[-0.02em]', dark && 'text-paper')}>
                  {title}
                </h2>
              ) : null}
              {subtitle ? (
                <p className={cx('mt-1 text-[13px]', dark ? 'text-paper/60' : 'text-stone')}>{subtitle}</p>
              ) : null}
            </div>
            <button
              onClick={onClose}
              aria-label="닫기"
              className={cx(
                'mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors',
                dark ? 'text-paper/60 hover:bg-white/10 hover:text-paper' : 'text-stone hover:bg-white/10 hover:text-ink',
              )}
            >
              <X size={18} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export function Toast({ message, tone = 'info' }: { message: string | null; tone?: 'info' | 'error' }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={cx(
        'fixed bottom-6 left-1/2 z-[70] max-w-[min(90vw,420px)] -translate-x-1/2 rounded-full px-5 py-2.5 text-center text-[12.5px] font-medium shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9)] anim-up',
        tone === 'error' ? 'bg-accent text-white' : 'bg-ink text-paper',
      )}
    >
      {message}
    </div>
  );
}
