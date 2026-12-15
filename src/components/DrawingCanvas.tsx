import * as React from 'react';
import { Eraser, Highlighter, Pen, Trash2, Undo2 } from 'lucide-react';
import { canvasToDataUrl, type ExportOptions } from '../lib/utils';
import { cx } from './ui';

type Tool = 'pen' | 'highlighter' | 'eraser';

const CANVAS_SIZE = 1080;
const BACKGROUND = '#fffdf9';

const COLORS = [
  { name: '잉크', value: '#1f1d1a' },
  { name: '스톤', value: '#6e675d' },
  { name: '테라코타', value: '#b64b3f' },
  { name: '오커', value: '#d98e4a' },
  { name: '머스터드', value: '#e0bd4d' },
  { name: '세이지', value: '#8fa97b' },
  { name: '포레스트', value: '#4f7a6a' },
  { name: '슬레이트', value: '#3e5a76' },
  { name: '바이올렛', value: '#6b5b95' },
  { name: '더스티로즈', value: '#c97c8f' },
  { name: '웜그레이', value: '#a8a29a' },
  { name: '크림', value: '#f2e4d0' },
];

const BRUSHES = [
  { key: 'thin', label: '얇게', width: 5, dot: 'h-1.5 w-1.5' },
  { key: 'normal', label: '보통', width: 14, dot: 'h-2.5 w-2.5' },
  { key: 'thick', label: '굵게', width: 30, dot: 'h-3.5 w-3.5' },
];

const TOOLS: Array<{ key: Tool; label: string; icon: typeof Pen }> = [
  { key: 'pen', label: '펜', icon: Pen },
  { key: 'highlighter', label: '형광펜', icon: Highlighter },
  { key: 'eraser', label: '지우개', icon: Eraser },
];

export interface DrawingCanvasHandle {
  toDataUrl: (options?: ExportOptions) => string;
  reset: () => void;
  load: (dataUrl: string) => Promise<void>;
  isBlank: () => boolean;
}

export interface DrawingCanvasProps {
  disabled?: boolean;
  onStroke?: () => void;
  onBlankChange?: (blank: boolean) => void;
  className?: string;
}

export const DrawingCanvas = React.forwardRef<DrawingCanvasHandle, DrawingCanvasProps>(
  function DrawingCanvas({ disabled, onStroke, onBlankChange, className }, ref) {
    const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
    const drawing = React.useRef(false);
    const lastPoint = React.useRef<{ x: number; y: number } | null>(null);
    const history = React.useRef<string[]>([]);
    const blank = React.useRef(true);

    const [color, setColor] = React.useState(COLORS[0].value);
    const [brush, setBrush] = React.useState(1);
    const [tool, setTool] = React.useState<Tool>('pen');
    const [undoCount, setUndoCount] = React.useState(0);
    const [isBlank, setIsBlank] = React.useState(true);

    const markBlank = React.useCallback(
      (value: boolean) => {
        if (blank.current === value) return;
        blank.current = value;
        setIsBlank(value);
        onBlankChange?.(value);
      },
      [onBlankChange],
    );

    const ctxOf = () => canvasRef.current?.getContext('2d') ?? null;

    const paintBackground = React.useCallback((ctx: CanvasRenderingContext2D) => {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.restore();
    }, []);

    const pushHistory = React.useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      history.current.push(canvas.toDataURL('image/webp', 0.6));
      if (history.current.length > 25) history.current.shift();
      setUndoCount(history.current.length - 1);
    }, []);

    React.useEffect(() => {
      const ctx = ctxOf();
      if (!ctx) return;
      paintBackground(ctx);
      history.current = [];
      pushHistory();
      markBlank(true);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const applyBrush = (ctx: CanvasRenderingContext2D) => {
      const width = BRUSHES[brush].width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (tool === 'eraser') {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = BACKGROUND;
        ctx.lineWidth = width * 2.2;
      } else if (tool === 'highlighter') {
        ctx.globalAlpha = 0.3;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = color;
        ctx.lineWidth = width * 3.2;
      } else {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
      }
    };

    const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * CANVAS_SIZE,
        y: ((event.clientY - rect.top) / rect.height) * CANVAS_SIZE,
      };
    };

    const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      const canvas = canvasRef.current;
      const ctx = ctxOf();
      if (!canvas || !ctx) return;
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
      drawing.current = true;
      const point = pointFromEvent(event);
      lastPoint.current = point;

      ctx.save();
      applyBrush(ctx);
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(point.x + 0.01, point.y + 0.01);
      ctx.stroke();
      ctx.restore();

      markBlank(false);
      onStroke?.();
    };

    const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
      if (!drawing.current || disabled) return;
      const ctx = ctxOf();
      const last = lastPoint.current;
      if (!ctx || !last) return;
      event.preventDefault();
      const point = pointFromEvent(event);

      ctx.save();
      applyBrush(ctx);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      const midX = (last.x + point.x) / 2;
      const midY = (last.y + point.y) / 2;
      ctx.quadraticCurveTo(last.x, last.y, midX, midY);
      ctx.stroke();
      ctx.restore();

      lastPoint.current = point;
    };

    const endStroke = () => {
      if (!drawing.current) return;
      drawing.current = false;
      lastPoint.current = null;
      pushHistory();
    };

    const restore = React.useCallback(
      (dataUrl: string) => {
        const canvas = canvasRef.current;
        const ctx = ctxOf();
        if (!canvas || !ctx) return;
        const image = new Image();
        image.onload = () => {
          paintBackground(ctx);
          ctx.drawImage(image, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
        };
        image.src = dataUrl;
      },
      [paintBackground],
    );

    const undo = React.useCallback(() => {
      if (history.current.length <= 1) return;
      history.current.pop();
      const previous = history.current[history.current.length - 1];
      setUndoCount(history.current.length - 1);
      restore(previous);
      markBlank(history.current.length <= 1);
    }, [markBlank, restore]);

    const resetCanvas = React.useCallback(() => {
      const ctx = ctxOf();
      if (!ctx) return;
      paintBackground(ctx);
      history.current = [];
      pushHistory();
      markBlank(true);
    }, [markBlank, paintBackground, pushHistory]);

    React.useImperativeHandle(
      ref,
      () => ({
        toDataUrl: (options) => {
          const canvas = canvasRef.current;
          if (!canvas) return '';
          return canvasToDataUrl(canvas, options);
        },
        reset: resetCanvas,
        load: (dataUrl: string) =>
          new Promise<void>((resolve) => {
            const ctx = ctxOf();
            if (!ctx) return resolve();
            const image = new Image();
            image.onload = () => {
              paintBackground(ctx);
              ctx.drawImage(image, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
              history.current = [];
              pushHistory();
              markBlank(false);
              resolve();
            };
            image.onerror = () => resolve();
            image.src = dataUrl;
          }),
        isBlank: () => blank.current,
      }),
      [markBlank, paintBackground, pushHistory, resetCanvas],
    );

    return (
      <div className={cx('select-none', className)}>
        <div className="relative overflow-hidden rounded-2xl border border-line bg-[#fffdf9] shadow-[0_20px_44px_-38px_rgba(27,25,23,0.8)]">
          <canvas
            ref={canvasRef}
            width={CANVAS_SIZE}
            height={CANVAS_SIZE}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endStroke}
            onPointerCancel={endStroke}
            className={cx('block h-auto w-full touch-none', disabled && 'pointer-events-none opacity-80')}
            style={{ cursor: disabled ? 'default' : 'crosshair' }}
          />
          {isBlank && !disabled ? (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-stone-light">
              <p className="text-[13px] font-medium">여기에 그려 주세요</p>
              <p className="text-[11px]">손가락이든 마우스든, 선 하나면 충분해요</p>
            </div>
          ) : null}
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-12 gap-1.5">
            {COLORS.map((item) => {
              const selected = color === item.value && tool !== 'eraser';
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setColor(item.value);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  aria-label={item.name}
                  title={item.name}
                  className={cx(
                    'aspect-square rounded-full border transition-all duration-150',
                    selected
                      ? 'scale-110 border-ink/50 ring-2 ring-ink/15 ring-offset-1 ring-offset-paper'
                      : 'border-black/10 hover:scale-105',
                  )}
                  style={{ backgroundColor: item.value }}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2">
            <div className="flex items-center gap-1 rounded-full border border-line bg-white/70 p-1">
              {BRUSHES.map((item, index) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setBrush(index)}
                  aria-label={`붓 굵기 ${item.label}`}
                  title={item.label}
                  className={cx(
                    'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                    brush === index ? 'bg-ink text-paper' : 'text-stone hover:bg-black/5 hover:text-ink',
                  )}
                >
                  <span className={cx('rounded-full bg-current', item.dot)} />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-line bg-white/70 p-1">
              {TOOLS.map((item) => {
                const Icon = item.icon;
                const active = tool === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTool(item.key)}
                    aria-label={item.label}
                    title={item.label}
                    className={cx(
                      'inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors',
                      active ? 'bg-ink text-paper' : 'text-stone hover:bg-black/5 hover:text-ink',
                    )}
                  >
                    <Icon size={15} />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={undo}
                disabled={undoCount <= 0}
                aria-label="되돌리기"
                title="되돌리기"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/70 text-stone transition-colors hover:border-ink/25 hover:text-ink disabled:opacity-35"
              >
                <Undo2 size={15} />
              </button>
              <button
                type="button"
                onClick={resetCanvas}
                aria-label="전체 지우기"
                title="전체 지우기"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white/70 text-stone transition-colors hover:border-accent/40 hover:text-accent"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  },
);
