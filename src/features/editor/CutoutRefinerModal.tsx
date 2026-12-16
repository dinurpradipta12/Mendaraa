import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Eye,
  EyeOff,
  Paintbrush,
  Redo2,
  RotateCcw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ModalDialog } from '../../components/ui/ModalDialog';
import { useEditorStore } from './editorStore';

type BrushTool = 'restore' | 'erase';
type BackdropMode = 'checker' | 'red' | 'dark';

const MAX_UNDO_STEPS = 25;

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk dirapikan.'));
    img.src = src;
  });
}

export function CutoutRefinerModal() {
  const {
    document: doc,
    refineCutoutComponentId,
    closeCutoutRefiner,
    updateComponent,
  } = useEditorStore();

  const targetComp = (() => {
    if (!doc || !refineCutoutComponentId) return null;
    for (const pg of doc.pages) {
      const found = pg.components.find((c) => c.id === refineCutoutComponentId);
      if (found) return found;
    }
    return null;
  })();

  const open = Boolean(targetComp && targetComp.type === 'image');
  const props = (targetComp?.props ?? {}) as Record<string, unknown>;
  const currentSrc = typeof props.src === 'string' ? props.src : '';
  const originalSrc =
    typeof props.originalSrc === 'string' && props.originalSrc ? props.originalSrc : currentSrc;

  const [tool, setTool] = useState<BrushTool>('restore');
  const [brushSize, setBrushSize] = useState(36);
  const [softness, setSoftness] = useState(35); // 0 = hard edge, 100 = very soft feather
  const [backdrop, setBackdrop] = useState<BackdropMode>('red');
  const [showGhost, setShowGhost] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialMaskDataRef = useRef<ImageData | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const redoStackRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  }, []);

  const compositeDisplay = useCallback(() => {
    const display = displayCanvasRef.current;
    const orig = origCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!display || !orig || !mask) return;
    const ctx = display.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, display.width, display.height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(orig, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }, []);

  // Load original + current cutout into offscreen canvases when modal opens
  useEffect(() => {
    if (!open || !currentSrc || !originalSrc) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncHistoryFlags();

    Promise.all([loadImg(originalSrc), loadImg(currentSrc)])
      .then(([origImg, cutImg]) => {
        if (cancelled) return;
        const w = Math.max(1, cutImg.naturalWidth || origImg.naturalWidth);
        const h = Math.max(1, cutImg.naturalHeight || origImg.naturalHeight);

        const origC = window.document.createElement('canvas');
        origC.width = w;
        origC.height = h;
        const origCtx = origC.getContext('2d');
        if (origCtx) {
          origCtx.drawImage(origImg, 0, 0, w, h);
        }

        const maskC = window.document.createElement('canvas');
        maskC.width = w;
        maskC.height = h;
        const maskCtx = maskC.getContext('2d');
        if (maskCtx) {
          maskCtx.drawImage(cutImg, 0, 0, w, h);
          initialMaskDataRef.current = maskCtx.getImageData(0, 0, w, h);
        }

        origCanvasRef.current = origC;
        maskCanvasRef.current = maskC;
        setDims({ w, h });

        // Fit image nicely inside modal viewport (~540x460)
        const fit = Math.min(1, 560 / w, 440 / h);
        setZoom(Math.max(0.25, Number(fit.toFixed(2))));

        requestAnimationFrame(() => {
          if (displayCanvasRef.current) {
            displayCanvasRef.current.width = w;
            displayCanvasRef.current.height = h;
            compositeDisplay();
          }
          setLoading(false);
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat gambar.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, currentSrc, originalSrc, compositeDisplay, syncHistoryFlags]);

  const pushUndoSnapshot = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, mask.width, mask.height);
    undoStackRef.current.push(snap);
    if (undoStackRef.current.length > MAX_UNDO_STEPS) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const handleUndo = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask || undoStackRef.current.length === 0) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, mask.width, mask.height);
    const prev = undoStackRef.current.pop()!;
    redoStackRef.current.push(current);
    ctx.putImageData(prev, 0, 0);
    compositeDisplay();
    syncHistoryFlags();
  }, [compositeDisplay, syncHistoryFlags]);

  const handleRedo = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask || redoStackRef.current.length === 0) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    const current = ctx.getImageData(0, 0, mask.width, mask.height);
    const next = redoStackRef.current.pop()!;
    undoStackRef.current.push(current);
    ctx.putImageData(next, 0, 0);
    compositeDisplay();
    syncHistoryFlags();
  }, [compositeDisplay, syncHistoryFlags]);

  const handleResetToInitial = () => {
    const mask = maskCanvasRef.current;
    const initial = initialMaskDataRef.current;
    if (!mask || !initial) return;
    const ctx = mask.getContext('2d');
    if (!ctx) return;
    pushUndoSnapshot();
    ctx.putImageData(initial, 0, 0);
    compositeDisplay();
  };

  // Keyboard shortcuts while modal is open: [ / ] brush size, Cmd+Z / Cmd+Shift+Z undo/redo
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === '[') {
        setBrushSize((s) => Math.max(6, s - 6));
      } else if (e.key === ']') {
        setBrushSize((s) => Math.min(140, s + 6));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleUndo, handleRedo]);

  const stampBrush = useCallback(
    (x: number, y: number) => {
      const mask = maskCanvasRef.current;
      if (!mask) return;
      const ctx = mask.getContext('2d');
      if (!ctx) return;

      const radius = Math.max(3, brushSize / 2);
      const innerR = radius * Math.max(0, 1 - softness / 100);

      ctx.save();
      ctx.globalCompositeOperation = tool === 'restore' ? 'source-over' : 'destination-out';
      const grad = ctx.createRadialGradient(x, y, innerR, x, y, radius);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
    [brushSize, softness, tool]
  );

  const getImageCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      localX: e.clientX - rect.left,
      localY: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (loading || !dims.w) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getImageCoords(e);
    if (!pt) return;
    pushUndoSnapshot();
    drawingRef.current = true;
    lastPtRef.current = { x: pt.x, y: pt.y };
    setCursorPos({ x: pt.localX, y: pt.localY });
    stampBrush(pt.x, pt.y);
    compositeDisplay();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getImageCoords(e);
    if (!pt) return;
    setCursorPos({ x: pt.localX, y: pt.localY });
    if (!drawingRef.current || !lastPtRef.current) return;

    const prev = lastPtRef.current;
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    const dist = Math.hypot(dx, dy);
    const step = Math.max(1.5, (brushSize / 2) * 0.25);

    if (dist < step) {
      stampBrush(pt.x, pt.y);
    } else {
      const steps = Math.ceil(dist / step);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        stampBrush(prev.x + dx * t, prev.y + dy * t);
      }
    }
    lastPtRef.current = { x: pt.x, y: pt.y };
    compositeDisplay();
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
  };

  const handleApply = () => {
    const display = displayCanvasRef.current;
    if (!display || !targetComp) return;
    const refinedDataUrl = display.toDataURL('image/png');
    updateComponent(
      targetComp.id,
      (cmp) => ({
        ...cmp,
        props: {
          ...cmp.props,
          originalSrc,
          src: refinedDataUrl,
          bgRemoved: true,
        },
      }),
      true
    );
    closeCutoutRefiner();
  };

  if (!open) return null;

  const displayW = Math.max(1, Math.round(dims.w * zoom));
  const displayH = Math.max(1, Math.round(dims.h * zoom));
  const cursorDiameter = Math.max(6, brushSize * zoom);

  return (
    <ModalDialog
      open={open}
      onClose={closeCutoutRefiner}
      title="Rapikan Potongan AI (Restore & Erase Brush)"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-3">
        <p className="text-xs text-[var(--muted)]">
          Sapukan kuas <strong>Restore</strong> untuk mengembalikan bagian yang terpotong (misal
          hijab/baju putih), atau kuas <strong>Erase</strong> untuk menghapus sisa background.
        </p>
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--line)] bg-[var(--card-2)] px-3 py-2">
          {/* Brush Tool Switcher */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('restore')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tool === 'restore'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-[var(--ink-2)] ring-1 ring-[var(--line-2)] hover:bg-[var(--well)]'
              }`}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              <span>Restore (Kembalikan)</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('erase')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tool === 'erase'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-white text-[var(--ink-2)] ring-1 ring-[var(--line-2)] hover:bg-[var(--well)]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              <span>Erase (Hapus)</span>
            </button>
          </div>

          {/* Sliders: Size & Softness */}
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <label className="flex items-center gap-2 font-medium text-[var(--ink-2)]">
              <span>Ukuran: {brushSize}px</span>
              <input
                type="range"
                min={6}
                max={140}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-24 accent-[var(--accent)]"
              />
            </label>
            <label className="flex items-center gap-2 font-medium text-[var(--ink-2)]">
              <span>Halus: {softness}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={softness}
                onChange={(e) => setSoftness(Number(e.target.value))}
                className="w-20 accent-[var(--accent)]"
              />
            </label>
          </div>

          {/* Undo / Redo / Reset */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              title="Undo (Cmd+Z)"
              className="rounded-lg border border-[var(--line-2)] bg-white p-1.5 text-[var(--ink-2)] hover:bg-[var(--well)] disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={handleRedo}
              title="Redo (Cmd+Shift+Z)"
              className="rounded-lg border border-[var(--line-2)] bg-white p-1.5 text-[var(--ink-2)] hover:bg-[var(--well)] disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleResetToInitial}
              title="Reset goresan"
              className="rounded-lg border border-[var(--line-2)] bg-white p-1.5 text-[var(--ink-2)] hover:bg-[var(--well)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Secondary View Bar: Backdrop Contrast, Ghost Original Guide, Zoom */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[var(--muted)]">Latar Cek:</span>
            {([
              { id: 'red', label: 'Merah Kontras' },
              { id: 'checker', label: 'Transparan' },
              { id: 'dark', label: 'Gelap' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBackdrop(opt.id)}
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition ${
                  backdrop === opt.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] ring-1 ring-[var(--accent)]/40'
                    : 'bg-[var(--card-2)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowGhost((g) => !g)}
              title="Tampilkan bayangan foto asli agar mudah melihat batas hijab/objek"
              className={`ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition ${
                showGhost
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                  : 'bg-[var(--card-2)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {showGhost ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>Panduan Foto Asli</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.2).toFixed(2))))}
              className="rounded-md border border-[var(--line-2)] bg-white p-1 text-[var(--ink-2)] hover:bg-[var(--well)]"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-center font-mono text-[11px] font-semibold text-[var(--ink)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))}
              className="rounded-md border border-[var(--line-2)] bg-white p-1 text-[var(--ink-2)] hover:bg-[var(--well)]"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Brush Canvas Viewport */}
        <div
          ref={stageRef}
          className="relative flex h-[440px] w-full items-center justify-center overflow-auto rounded-2xl border border-[var(--line-2)] bg-stone-200/70 p-4"
        >
          {loading ? (
            <div className="text-xs font-medium text-[var(--muted)]">Memuat kanvas potongan...</div>
          ) : errorMsg ? (
            <div className="text-xs font-medium text-rose-600">{errorMsg}</div>
          ) : (
            <div
              className="relative shrink-0 overflow-hidden rounded-lg shadow-md"
              style={{
                width: displayW,
                height: displayH,
                backgroundColor:
                  backdrop === 'red'
                    ? '#b91c1c'
                    : backdrop === 'dark'
                      ? '#18181b'
                      : '#ffffff',
                backgroundImage:
                  backdrop === 'checker'
                    ? 'linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(-45deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e5e7eb 75%), linear-gradient(-45deg, transparent 75%, #e5e7eb 75%)'
                    : undefined,
                backgroundSize: backdrop === 'checker' ? '16px 16px' : undefined,
                backgroundPosition:
                  backdrop === 'checker' ? '0 0, 0 8px, 8px -8px, -8px 0px' : undefined,
              }}
            >
              {/* Semi-transparent original photo ghost guide underneath */}
              {showGhost && originalSrc && (
                <img
                  src={originalSrc}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full object-fill opacity-28"
                />
              )}

              <canvas
                ref={displayCanvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={() => {
                  setCursorPos(null);
                  handlePointerUp();
                }}
                style={{ width: displayW, height: displayH, touchAction: 'none' }}
                className="relative z-10 block cursor-none"
              />

              {/* Live Brush Size Ring Cursor */}
              {cursorPos && (
                <div
                  className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow-xs"
                  style={{
                    left: cursorPos.x,
                    top: cursorPos.y,
                    width: cursorDiameter,
                    height: cursorDiameter,
                    borderColor: tool === 'restore' ? '#10b981' : '#f43f5e',
                    backgroundColor:
                      tool === 'restore'
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(244, 63, 94, 0.16)',
                  }}
                />
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-1">
          <p className="text-[10.5px] text-[var(--muted)]">
            Tips: Tekan <kbd className="rounded bg-[var(--well)] px-1 font-mono">[</kbd> /{' '}
            <kbd className="rounded bg-[var(--well)] px-1 font-mono">]</kbd> untuk ubah ukuran kuas ·{' '}
            <kbd className="rounded bg-[var(--well)] px-1 font-mono">Cmd+Z</kbd> untuk Undo
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeCutoutRefiner}
              className="rounded-xl border border-[var(--line-2)] bg-white px-4 py-2 text-xs font-semibold text-[var(--ink-2)] hover:bg-[var(--well)]"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={loading || Boolean(errorMsg)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--accent-hi)] disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Terapkan Potongan</span>
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
