import { makeId } from './utils';

export interface Me {
  id: string;
  nickname: string;
}

const memory = new Map<string, string>();

function get(key: string): string | null {
  const fallback = memory.get(key);
  if (fallback !== undefined) return fallback;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function set(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

function remove(key: string) {
  memory.delete(key);
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

const meKey = (code: string) => `mg:me:${code}`;

export function loadMe(code: string): Me | null {
  const raw = get(meKey(code));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Me;
    if (!parsed?.id || !parsed?.nickname) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createMe(nickname: string): Me {
  return { id: makeId(14), nickname };
}

export function saveMe(code: string, me: Me) {
  set(meKey(code), JSON.stringify(me));
}

export function clearMe(code: string) {
  remove(meKey(code));
}
