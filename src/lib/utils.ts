/** Small shared helpers: room codes, ids, hashing, time and canvas export. */

const CODE_ALPHABET = '0123456789';

export function makeRoomCode(length = 4): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < length; i += 1) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export function makeId(length = 14): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < length; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

/** SHA-256 hex of the host PIN. Falls back to a lightweight digest on non-secure origins. */
export async function hashPin(pin: string): Promise<string> {
  const value = pin.trim();
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(`mood-gallery:${value}`);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    /* fall through to the weak digest below */
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  const text = `mood-gallery:${value}`;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = (h1 ^ c) * 0x01000193;
    h2 = (h2 + c * (i + 7)) >>> 0;
  }
  return `w${(h1 >>> 0).toString(16)}${h2.toString(16)}`;
}

export function normalizeCode(raw: string): string {
  return raw.replace(/[^0-9]/g, '').slice(0, 4);
}

export function normalizeNickname(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 12);
}

export function normalizeCaption(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40);
}

export function formatClock(msRemaining: number): string {
  const total = Math.max(0, Math.ceil(msRemaining / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export interface ExportOptions {
  /** longest side in px */
  maxSize?: number;
  quality?: number;
  background?: string;
}

/**
 * Flattens a canvas onto an opaque paper background and returns a compact
 * data URL — small enough to live inside a single Firestore document.
 */
export function canvasToDataUrl(source: HTMLCanvasElement, options: ExportOptions = {}): string {
  const { maxSize = 1000, quality = 0.74, background = '#FFFDF9' } = options;
  const scale = Math.min(1, maxSize / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));

  const target = document.createElement('canvas');
  target.width = width;
  target.height = height;
  const ctx = target.getContext('2d');
  if (!ctx) return source.toDataURL('image/png');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(source, 0, 0, width, height);

  const webp = target.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return target.toDataURL('image/jpeg', quality);
}

