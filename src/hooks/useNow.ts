import * as React from 'react';

/** 지정한 주기로 갱신되는 현재 시각(ms). 타이머 표시용. */
export function useNow(intervalMs = 250, active = true): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs, active]);
  return now;
}

/** 남은 시간(ms). timerEndsAt 이 없으면 null. */
export function useRemaining(timerEndsAt: number | null | undefined): number | null {
  const active = typeof timerEndsAt === 'number' && timerEndsAt > 0;
  const now = useNow(200, active);
  if (!active || !timerEndsAt) return null;
  return Math.max(0, timerEndsAt - now);
}
