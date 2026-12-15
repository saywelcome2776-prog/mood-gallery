import * as React from 'react';
import { loadBackend, type BackendInfo } from './lib/backend';
import { BackendContext } from './lib/BackendContext';
import { useHashRoute } from './lib/router';
import { Landing, LogoMark } from './screens/Landing';
import { HostStage } from './screens/HostStage';
import { ParticipantView } from './screens/ParticipantView';

class Boundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="wall-texture flex min-h-full items-center justify-center px-6">
          <div className="max-w-sm text-center">
            <p className="label">Mood Gallery</p>
            <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">화면을 그리는 중 문제가 생겼어요</h1>
            <p className="mt-3 text-[13px] leading-relaxed text-stone">{this.state.error.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-full bg-ink px-6 py-2.5 text-[13px] font-semibold text-paper"
            >
              새로 고침
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [info, setInfo] = React.useState<BackendInfo | null>(null);
  const route = useHashRoute();

  React.useEffect(() => {
    // 단계가 바뀔 때 항상 화면 맨 위부터 보이게 (프로젝터/폰 공통)
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    let alive = true;
    loadBackend().then((result) => {
      if (alive) setInfo(result);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!info) {
    return (
      <div className="wall-texture flex min-h-full flex-col items-center justify-center gap-4">
        <LogoMark className="h-11 w-11 anim-pop" />
        <p className="text-[12px] tracking-[0.22em] text-stone uppercase">Mood Gallery</p>
      </div>
    );
  }

  return (
    <BackendContext.Provider value={info}>
      <Boundary>
        {route.name === 'landing' ? <Landing /> : null}
        {route.name === 'host' ? <HostStage key={route.code} code={route.code} /> : null}
        {route.name === 'play' ? <ParticipantView key={route.code} code={route.code} /> : null}
      </Boundary>
    </BackendContext.Provider>
  );
}
