import * as React from 'react';
import { ArrowRight, CircleDot, Clock3, KeyRound, Loader2, Play, Sparkles, Ticket, Wand2 } from 'lucide-react';
import { useBackend, useBackendInfo } from '../lib/BackendContext';
import { navigate, takeRoomFromQuery } from '../lib/router';
import { createMe, saveMe } from '../lib/session';
import { TOPIC_PRESETS, type PresetKey } from '../lib/types';
import { hashPin, makeRoomCode, normalizeCaption, normalizeCode, normalizeNickname } from '../lib/utils';
import { Badge, Button, Card, cx, Field, Input } from '../components/ui';

const FLOW = [
  { step: '01', title: '대기실', body: 'QR이나 4자리 코드로 입장' },
  { step: '02', title: '그리기', body: '60~120초, 내 기분을 한 장에' },
  { step: '03', title: '감상·투표', body: '이모지 반응과 한 표' },
  { step: '04', title: '시상식', body: '현실공감상부터 피카소상까지' },
];

const TIMER_OPTIONS = [60, 90, 120];

export function Landing() {
  const backend = useBackend();
  const { mode, warning, configured } = useBackendInfo();

  const [tab, setTab] = React.useState<'join' | 'host'>('join');
  const [code, setCode] = React.useState('');
  const [nickname, setNickname] = React.useState('');
  const [joining, setJoining] = React.useState(false);
  const [joinError, setJoinError] = React.useState<string | null>(null);
  const nicknameRef = React.useRef<HTMLInputElement | null>(null);

  const [presetKey, setPresetKey] = React.useState<PresetKey>('brain');
  const [customTopic, setCustomTopic] = React.useState('');
  const [timerSeconds, setTimerSeconds] = React.useState(90);
  const [pin, setPin] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [hostError, setHostError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const fromQuery = takeRoomFromQuery();
    if (fromQuery) {
      setCode(fromQuery);
      setTab('join');
      window.setTimeout(() => nicknameRef.current?.focus(), 120);
    }
  }, []);

  const selectedPreset = TOPIC_PRESETS.find((preset) => preset.key === presetKey) ?? TOPIC_PRESETS[0];

  async function handleJoin(event: React.FormEvent) {
    event.preventDefault();
    if (joining) return;
    setJoinError(null);
    const cleanCode = normalizeCode(code);
    const cleanNick = normalizeNickname(nickname);
    if (cleanCode.length !== 4) {
      setJoinError('방 코드 4자리를 입력해 주세요.');
      return;
    }
    if (!cleanNick) {
      setJoinError('닉네임을 입력해 주세요.');
      return;
    }
    setJoining(true);
    try {
      const room = await backend.getRoom(cleanCode);
      if (!room) {
        setJoinError(`‘${cleanCode}’ 방을 찾을 수 없어요. 코드를 다시 확인해 주세요.`);
        return;
      }
      if (room.phase === 'awards' && room.revealStage >= 4) {
        setJoinError('이 전시회는 이미 시상식이 끝났어요. 강사에게 새 라운드를 요청해 주세요.');
        return;
      }
      const me = createMe(cleanNick);
      await backend.joinRoom(cleanCode, me.id, me.nickname);
      saveMe(cleanCode, me);
      navigate(`play/${cleanCode}`);
    } catch (error) {
      setJoinError((error as Error)?.message ?? '입장하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setJoining(false);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (creating) return;
    setHostError(null);
    const topic = presetKey === 'custom' ? normalizeCaption(customTopic) : selectedPreset.topic;
    if (!topic) {
      setHostError('주제를 입력해 주세요. (예: 오늘 나에게 필요한 것)');
      return;
    }
    const pinValue = pin.trim() || '0000';
    if (!/^\d{4}$/.test(pinValue)) {
      setHostError('강사 비밀번호는 숫자 4자리로 정해 주세요.');
      return;
    }

    setCreating(true);
    try {
      const hostPinHash = await hashPin(pinValue);
      let createdCode = '';
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const candidate = makeRoomCode(4);
        const exists = await backend.roomExists(candidate);
        if (exists) continue;
        await backend.createRoom({
          code: candidate,
          hostPinHash,
          presetKey,
          topic,
          timerSeconds,
        });
        createdCode = candidate;
        break;
      }
      if (!createdCode) throw new Error('방 코드를 만들지 못했어요. 다시 시도해 주세요.');
      navigate(`host/${createdCode}`);
    } catch (error) {
      setHostError((error as Error)?.message ?? '무대를 열지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="wall-texture min-h-full">
      <div className="mx-auto flex min-h-full w-full max-w-[1180px] flex-col px-5 pb-12 pt-6 sm:px-8 lg:pt-10">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <div className="leading-tight">
              <p className="text-[14px] font-semibold tracking-[-0.01em]">마음 전시회</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-stone">Mood Gallery</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {mode === 'demo' ? (
              <Badge tone="gold">
                <CircleDot size={10} /> 데모 모드
              </Badge>
            ) : (
              <Badge tone="neutral">
                <CircleDot size={10} className="text-[#16a34a]" /> 실시간 연결
              </Badge>
            )}
          </div>
        </header>

        {(warning || (!configured && mode === 'demo')) && (
          <div className="mt-5 rounded-2xl border border-[#1e3a5f] bg-[#0d2740] px-4 py-3 text-[12.5px] leading-relaxed text-[#93c5fd]">
            <p className="font-semibold">{warning ? 'Firebase 연결을 확인해 주세요' : '지금은 데모 모드로 열려 있어요'}</p>
            <p className="mt-1 text-[#7dd3fc]">
              {warning ??
                '이 브라우저 안에서만 저장돼 강사 무대와 참여자 화면을 같이 미리 볼 수 있어요. 실제 수업에서 여러 기기가 함께 쓰려면 README의 Firebase 연결 4단계만 마치면 됩니다.'}
            </p>
          </div>
        )}

        <div className="mt-8 grid flex-1 items-start gap-10 lg:mt-12 lg:grid-cols-[1.05fr_minmax(380px,0.95fr)] lg:items-center lg:gap-16">
          <section className="anim-up">
            <p className="label">Icebreaking · 20대 이상 성인 워크숍</p>
            <h1 className="mt-4 text-[clamp(40px,7.2vw,68px)] font-semibold leading-[0.98] tracking-[-0.045em]">
              마음
              <br />
              전시회
            </h1>
            <p className="mt-3 font-mono text-[12px] uppercase tracking-[0.3em] text-stone-light">Mood Gallery</p>

            <p className="mt-6 max-w-[430px] text-[15px] leading-[1.75] text-ink-soft">
              1분 30초, 지금 내 기분을 한 장의 그림으로.
              <br />
              완성된 작품은 강당 스크린에 갤러리처럼 걸리고,
              <br />
              한 줄 제목과 이모지 반응으로 오늘의 공기를 나눕니다.
            </p>

            <div className="mt-9 grid max-w-[520px] grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 sm:gap-x-4">
              {FLOW.map((item) => (
                <div key={item.step} className="border-t border-line pt-3">
                  <p className="font-mono text-[11px] tracking-[0.18em] text-stone-light">{item.step}</p>
                  <p className="mt-1.5 text-[13.5px] font-semibold">{item.title}</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-stone">{item.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-stone">
              <span className="inline-flex items-center gap-1.5">
                <Ticket size={13} /> 가입·설치 없이 입장
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 size={13} /> 4단계 · 약 12분
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={13} /> 최대 200명 동시 접속
              </span>
            </div>
          </section>

          <section className="anim-up delay-2 w-full">
            <Card className="overflow-hidden shadow-[0_30px_70px_-40px_rgba(0,0,0,0.85)]">
              <div className="flex border-b border-line-soft">
                <button
                  onClick={() => setTab('join')}
                  className={cx(
                    'relative flex-1 px-5 py-4 text-[13.5px] font-semibold transition-colors',
                    tab === 'join' ? 'text-ink' : 'text-stone hover:text-ink-soft',
                  )}
                >
                  참여자 입장
                  {tab === 'join' ? <span className="absolute inset-x-4 bottom-0 h-[2px] bg-ink" /> : null}
                </button>
                <button
                  onClick={() => setTab('host')}
                  className={cx(
                    'relative flex-1 px-5 py-4 text-[13.5px] font-semibold transition-colors',
                    tab === 'host' ? 'text-ink' : 'text-stone hover:text-ink-soft',
                  )}
                >
                  강사 · 새 무대 열기
                  {tab === 'host' ? <span className="absolute inset-x-4 bottom-0 h-[2px] bg-ink" /> : null}
                </button>
              </div>

              {tab === 'join' ? (
                <form onSubmit={handleJoin} className="space-y-5 px-5 py-6 sm:px-7 sm:py-7">
                  <Field label="방 코드" hint="강사가 알려 준 4자리">
                    <input
                      value={code}
                      onChange={(event) => {
                        const next = normalizeCode(event.target.value);
                        setCode(next);
                        if (next.length === 4) nicknameRef.current?.focus();
                      }}
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={4}
                      placeholder="0000"
                      aria-label="방 코드"
                      className="h-16 w-full rounded-xl border border-line bg-surface px-4 text-center font-mono text-[34px] tracking-[0.3em] text-ink placeholder:text-stone-light/60 focus:border-accent/60 focus:outline-none focus:ring-4 focus:ring-accent/15"
                    />
                  </Field>

                  <Field label="닉네임" htmlFor="nickname" hint="12자까지">
                    <Input
                      id="nickname"
                      ref={nicknameRef}
                      value={nickname}
                      onChange={(event) => setNickname(event.target.value)}
                      maxLength={12}
                      placeholder="예: 수원 3조 김선생"
                      autoComplete="off"
                    />
                  </Field>

                  {joinError ? <p className="text-[12.5px] font-medium text-[#fca5a5]">{joinError}</p> : null}

                  <Button type="submit" size="lg" full disabled={joining}>
                    {joining ? <Loader2 size={16} className="animate-spin" /> : null}
                    {joining ? '들어가는 중...' : '전시회 입장'}
                    {!joining ? <ArrowRight size={16} /> : null}
                  </Button>

                  <p className="text-center text-[11.5px] leading-relaxed text-stone">
                    QR로 찍었다면 방 코드가 자동으로 채워져 있어요.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleCreate} className="space-y-5 px-5 py-6 sm:px-7 sm:py-7">
                  <Field label="주제" hint="강사 테마 프리셋">
                    <div className="grid gap-2">
                      {TOPIC_PRESETS.map((preset) => {
                        const active = preset.key === presetKey;
                        return (
                          <button
                            key={preset.key}
                            type="button"
                            onClick={() => setPresetKey(preset.key)}
                            className={cx(
                              'flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                              active
                                ? 'border-accent/70 bg-accent-soft shadow-[0_12px_26px_-20px_rgba(255,46,147,0.8)]'
                                : 'border-line bg-white/[0.03] hover:border-accent/40',
                            )}
                          >
                            <span
                              className={cx(
                                'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                                active ? 'bg-accent' : 'bg-line',
                              )}
                            />
                            <span className="min-w-0">
                              <span className="block text-[13.5px] font-semibold text-ink">
                                {preset.key === 'custom' ? (
                                  <span className="inline-flex items-center gap-1.5">
                                    <Wand2 size={13} /> 직접 정하기
                                  </span>
                                ) : (
                                  preset.title
                                )}
                              </span>
                              <span className="mt-0.5 block text-[11.5px] text-stone">{preset.hint}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </Field>

                  {presetKey === 'custom' ? (
                    <Input
                      value={customTopic}
                      onChange={(event) => setCustomTopic(event.target.value)}
                      maxLength={40}
                      placeholder="예: 오늘 나에게 필요한 것"
                      aria-label="직접 입력한 주제"
                    />
                  ) : null}

                  <Field label="제한 시간">
                    <div className="grid grid-cols-3 gap-2">
                      {TIMER_OPTIONS.map((seconds) => (
                        <button
                          key={seconds}
                          type="button"
                          onClick={() => setTimerSeconds(seconds)}
                          className={cx(
                            'h-11 rounded-xl border text-[13.5px] font-semibold transition-colors',
                            timerSeconds === seconds
                              ? 'border-ink bg-ink text-paper'
                              : 'border-line bg-white/[0.03] text-ink-soft hover:border-accent/40',
                          )}
                        >
                          {seconds}초
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label="강사 비밀번호" hint="비우면 0000">
                    <div className="relative">
                      <KeyRound size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone" />
                      <Input
                        value={pin}
                        onChange={(event) => setPin(normalizeCode(event.target.value))}
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="0000"
                        aria-label="강사 비밀번호"
                        className="pl-11 font-mono tracking-[0.3em]"
                      />
                    </div>
                  </Field>

                  {hostError ? <p className="text-[12.5px] font-medium text-[#fca5a5]">{hostError}</p> : null}

                  <Button type="submit" size="lg" full variant="accent" disabled={creating}>
                    {creating ? <Loader2 size={16} className="animate-spin" /> : <Play size={15} />}
                    {creating ? '무대를 준비하는 중...' : '새 무대 열기'}
                  </Button>

                  <p className="text-center text-[11.5px] leading-relaxed text-stone">
                    무대를 열면 방 코드와 QR이 바로 만들어져요.
                    <br />
                    프로젝터에는 그 화면을 그대로 띄우면 됩니다.
                  </p>
                </form>
              )}
            </Card>

            <p className="mt-4 text-center text-[11px] leading-relaxed text-stone-light">
              방 코드만 알면 누구나 입장 · 종료 후에는 강사가 데이터를 한 번에 비웁니다
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cx('h-9 w-9', className)} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#f8fafc" />
      <rect x="8" y="9" width="24" height="19" rx="1.6" fill="none" stroke="#0b1120" strokeWidth="1.6" />
      <path
        d="M11 24c2.6-4.6 4.4-7 6.2-7 1.9 0 2.5 3.1 4.4 3.1 1.8 0 2.5-5 5.4-5"
        fill="none"
        stroke="#ff2e93"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="16" y="31" width="8" height="1.7" rx="0.85" fill="#0b1120" />
    </svg>
  );
}
