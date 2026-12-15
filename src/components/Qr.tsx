import * as React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { joinUrl } from '../lib/router';
import { Button, cx } from './ui';

export function useCopy() {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<number | null>(null);

  const copy = React.useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
      } catch {
        /* ignore */
      }
      document.body.removeChild(area);
    }
    setCopied(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1800);
  }, []);

  React.useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  return { copied, copy };
}

export function RoomCode({ code, size = 'md' }: { code: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const styles = {
    sm: 'text-[18px] tracking-[0.24em]',
    md: 'text-[32px] tracking-[0.28em]',
    lg: 'text-[52px] tracking-[0.3em]',
    xl: 'text-[clamp(56px,9vw,132px)] tracking-[0.22em]',
  } as const;
  return (
    <span className={cx('font-mono font-medium tabular leading-none text-ink', styles[size])}>{code}</span>
  );
}

/** 강사용: QR + 방 코드 + 링크 복사 */
export function InvitePanel({ code, compact = false }: { code: string; compact?: boolean }) {
  const url = joinUrl(code);
  const { copied, copy } = useCopy();

  return (
    <div className={cx('flex w-full flex-col items-center', compact ? 'gap-3' : 'gap-5')}>
      <div className={cx('rounded-2xl bg-white p-3 shadow-[0_18px_40px_-28px_rgba(15,23,42,0.6)]', compact && 'p-2')}>
        <QRCodeSVG value={url} size={compact ? 148 : 232} level="M" marginSize={0} bgColor="#ffffff" fgColor="#0b1120" />
      </div>
      <div className="text-center">
        <p className="label">방 코드 · Room</p>
        <div className={cx('mt-1.5', compact ? 'text-[26px]' : '')}>
          <RoomCode code={code} size={compact ? 'sm' : 'md'} />
        </div>
      </div>
      <div className="flex w-full items-center gap-2">
        <button
          onClick={() => copy(url)}
          className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-line bg-white/[0.05] px-3 text-left text-[12px] text-stone transition-colors hover:border-accent/50 hover:text-ink"
        >
          {copied ? <Check size={14} className="shrink-0 text-accent" /> : <Copy size={14} className="shrink-0" />}
          <span className="truncate">{copied ? '링크를 복사했어요' : url.replace(/^https?:\/\//, '')}</span>
        </button>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/[0.05] text-stone transition-colors hover:border-accent/50 hover:text-ink"
          title="참여자 화면 미리 열기"
          aria-label="참여자 화면 미리 열기"
        >
          <ExternalLink size={15} />
        </a>
      </div>
    </div>
  );
}

/** 프로젝터용 아주 큰 QR */
export function BigQR({ code }: { code: string }) {
  const url = joinUrl(code);
  const { copied, copy } = useCopy();
  return (
    <div className="flex flex-col items-center justify-center gap-6">
      <div className="w-full max-w-[min(58vh,560px)] rounded-3xl bg-white p-5 shadow-[0_40px_80px_-50px_rgba(0,0,0,0.5)] [&>svg]:h-auto [&>svg]:w-full">
        <QRCodeSVG value={url} size={560} level="M" marginSize={0} bgColor="#ffffff" fgColor="#0b1120" />
      </div>
      <div className="text-center">
        <p className="label">방 코드</p>
        <div className="mt-2">
          <RoomCode code={code} size="xl" />
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => copy(url)}>
        {copied ? <Check size={15} /> : <Copy size={15} />}
        {copied ? '복사했어요' : '입장 링크 복사'}
      </Button>
    </div>
  );
}
