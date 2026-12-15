import * as React from 'react';

export type Route =
  | { name: 'landing' }
  | { name: 'host'; code: string }
  | { name: 'play'; code: string };

function parse(hash: string): Route {
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean) return { name: 'landing' };
  const [head, code] = clean.split('/');
  if ((head === 'host' || head === 'play') && code && /^\d{4}$/.test(code)) {
    return { name: head, code };
  }
  return { name: 'landing' };
}

export function currentRoute(): Route {
  return parse(window.location.hash);
}

export function navigate(path: '' | `host/${string}` | `play/${string}`) {
  const next = path ? `#/${path}` : '#/';
  if (window.location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return;
  }
  window.location.hash = next;
}

export function useHashRoute(): Route {
  const [route, setRoute] = React.useState<Route>(() => currentRoute());
  React.useEffect(() => {
    const onChange = () => setRoute(currentRoute());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** QR 로 들어온 ?room=1234 값을 읽고, 주소창에서는 지웁니다. */
export function takeRoomFromQuery(): string | null {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('room');
  if (!code) return null;
  const normalized = code.replace(/[^0-9]/g, '').slice(0, 4);
  params.delete('room');
  const search = params.toString();
  const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash || '#/'}`;
  window.history.replaceState(null, '', url);
  return normalized.length === 4 ? normalized : null;
}

/** 입장 링크 (QR에 담기는 주소) */
export function joinUrl(code: string): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}?room=${code}`;
}
