import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { BackendInfo } from '../lib/backend';
import { createDemoBackend } from '../lib/backend/demoStore';
import { BackendContext } from '../lib/BackendContext';
import { saveMe } from '../lib/session';
import { hashPin } from '../lib/utils';
import { HostStage } from './HostStage';
import { ParticipantView } from './ParticipantView';

const CODE = '7788';
const ART = 'data:image/webp;base64,AAAA';

async function setup() {
  localStorage.clear();
  sessionStorage.clear();
  const backend = createDemoBackend();
  await backend.createRoom({
    code: CODE,
    hostPinHash: await hashPin('0000'),
    presetKey: 'brain',
    topic: '지금 내 뇌 상태',
    timerSeconds: 60,
  });
  const info: BackendInfo = { backend, mode: 'demo', warning: null, configured: false };
  const wrap = (ui: React.ReactNode) => <BackendContext.Provider value={info}>{ui}</BackendContext.Provider>;
  return { backend, wrap };
}

describe('강사 무대', () => {
  it('대기실 → 그리기 → 감상 → 시상식으로 이어진다', async () => {
    const { backend, wrap } = await setup();
    render(wrap(<HostStage code={CODE} />));

    expect(await screen.findByRole('heading', { name: '지금 내 뇌 상태' })).toBeInTheDocument();
    expect(screen.getByText(/아직 아무도 없어요/)).toBeInTheDocument();

    await act(async () => {
      await backend.joinRoom(CODE, 'p1', '김선생');
    });
    expect(await screen.findByText('김선생')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /그리기 시작/ }));

    await waitFor(async () => {
      const room = await backend.getRoom(CODE);
      expect(room?.phase).toBe('drawing');
    });
    expect(await screen.findByText('그리는 중...')).toBeInTheDocument();

    await act(async () => {
      await backend.submitArtwork(CODE, {
        participantId: 'p1',
        nickname: '김선생',
        caption: '카페인 수혈 시급',
        imageData: ART,
      });
    });
    expect(await screen.findByText('카페인 수혈 시급')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /그리기 마감/ }));
    await waitFor(async () => {
      expect((await backend.getRoom(CODE))?.phase).toBe('gallery');
    });
    expect(await screen.findByText(/갤러리에 1점이 걸렸어요/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /시상식으로/ }));
    await waitFor(async () => {
      expect((await backend.getRoom(CODE))?.phase).toBe('awards');
    });
    expect(await screen.findByRole('heading', { name: '오늘의 시상식' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /3위 발표/ })).toBeInTheDocument();
  });
});

describe('참여자 화면', () => {
  it('대기실에서 캔버스로, 감상 단계에서 한 표를 행사한다', async () => {
    const { backend, wrap } = await setup();
    const me = { id: 'p9', nickname: '이선생' };
    saveMe(CODE, me);
    await backend.joinRoom(CODE, me.id, me.nickname);
    await backend.joinRoom(CODE, 'p1', '김선생');
    await backend.submitArtwork(CODE, {
      participantId: 'p1',
      nickname: '김선생',
      caption: '점심 먹고 졸림',
      imageData: ART,
    });

    render(wrap(<ParticipantView code={CODE} />));

    expect(await screen.findByText('입장 완료')).toBeInTheDocument();

    await act(async () => {
      await backend.updateRoom(CODE, { phase: 'drawing', timerEndsAt: Date.now() + 60_000 });
    });

    expect(await screen.findByLabelText('한 줄 제목')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /작품 출품하기/ }));
    expect(await screen.findByText(/한 획이라도 그려야/)).toBeInTheDocument();

    await act(async () => {
      await backend.updateRoom(CODE, { phase: 'gallery', timerEndsAt: null });
    });

    expect(await screen.findByText('점심 먹고 졸림')).toBeInTheDocument();
    const voteButton = await screen.findByRole('button', { name: /이 작품에 투표/ });
    fireEvent.click(voteButton);

    expect(await screen.findByRole('button', { name: /이 작품에 투표했어요/ })).toBeInTheDocument();
  });
});
