import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Diamond,
  Film,
  GripHorizontal,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AnimationPreset,
  ComponentAnimation,
  KeyframeStep,
} from '../../core/document/schema';
import { ANIMATION_PRESET_LABELS } from '../../core/animation/engine';
import { useEditorStore } from './editorStore';
import {
  ComponentTypeIconBadge,
  DEFAULT_SELECTED_TRACK_COLOR,
  DEFAULT_TRACK_COLOR,
  getComponentDisplayLabel,
  WARM_TRACK_COLORS,
} from './layerDisplay';

const DEFAULT_CUSTOM_KEYFRAMES: KeyframeStep[] = [
  { offset: 0, opacity: 0, translateX: 0, translateY: 24, scale: 0.95, rotate: 0, blur: 0 },
  { offset: 1, opacity: 1, translateX: 0, translateY: 0, scale: 1, rotate: 0, blur: 0 },
];

/**
 * Full-width Multi-Track Animation Timeline.
 * Detailed effect/preset gallery and keyframe property editing live in the Left Sidebar Inspector.
 */
import type { TimelineDockPosition } from './workspaceLayout';

export function AnimationTimeline({
  dock = 'bottom',
  onChangeDock,
  onHide,
}: {
  dock?: TimelineDockPosition;
  onChangeDock?: (dock: TimelineDockPosition) => void;
  onHide?: () => void;
} = {}) {
  const {
    document,
    activePageId,
    selectedIds,
    setSelectedIds,
    addAnimation,
    updateAnimation,
    deleteAnimation,
    triggerReplay,
  } = useEditorStore();

  const [expanded, setExpanded] = useState(true);
  const [timelineHeight, setTimelineHeight] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('mendaraa_timeline_h'));
      return Number.isFinite(saved) && saved >= 76 && saved <= 460 ? saved : 160;
    } catch {
      return 160;
    }
  });
  const [timelineSideWidth, setTimelineSideWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('mendaraa_timeline_w'));
      return Number.isFinite(saved) && saved >= 260 && saved <= 540 ? saved : 320;
    } catch {
      return 320;
    }
  });
  const [timelineSpanMs, setTimelineSpanMs] = useState(5000);
  const [playheadMs, setPlayheadMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(false);
  const [selectedTrackKey, setSelectedTrackKey] = useState<string | null>(null);
  const [colorPickerTrackKey, setColorPickerTrackKey] = useState<string | null>(null);
  const [targetLayerId, setTargetLayerId] = useState<string>('');
  const [quickPreset, setQuickPreset] = useState<AnimationPreset>('slide-up');

  useEffect(() => {
    if (!colorPickerTrackKey) return;
    const handleClose = () => setColorPickerTrackKey(null);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setColorPickerTrackKey(null);
    };
    window.addEventListener('pointerdown', handleClose);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleClose);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [colorPickerTrackKey]);

  const rulerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTime = useRef<number>(0);

  const page = document?.pages.find((p) => p.id === activePageId);

  const tracks = useMemo(() => {
    if (!page) return [];
    return page.components.flatMap((cmp) =>
      cmp.animations.map((anim) => ({
        key: `${cmp.id}:${anim.id}`,
        cmp,
        anim,
      }))
    );
  }, [page]);

  useEffect(() => {
    if (selectedIds.length > 0) {
      setTargetLayerId(selectedIds[0]);
      const matchingTrack = tracks.find((t) => t.cmp.id === selectedIds[0]);
      if (matchingTrack) {
        setSelectedTrackKey(matchingTrack.key);
      }
    } else if (page && page.components.length > 0 && !targetLayerId) {
      setTargetLayerId(page.components[0].id);
    }
  }, [selectedIds, page, tracks, targetLayerId]);

  const activeTrack =
    tracks.find((t) => t.key === selectedTrackKey) ?? tracks[0] ?? null;

  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameTime.current = performance.now();
    const tick = (now: number) => {
      const dt = now - lastFrameTime.current;
      lastFrameTime.current = now;
      setPlayheadMs((prev) => {
        const next = prev + dt;
        if (next >= timelineSpanMs) {
          if (loopPlayback) {
            triggerReplay();
            return 0;
          }
          setIsPlaying(false);
          return timelineSpanMs;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, timelineSpanMs, loopPlayback, triggerReplay]);

  if (!document || !page) return null;

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (playheadMs >= timelineSpanMs) setPlayheadMs(0);
      triggerReplay();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    setIsPlaying(false);
    setPlayheadMs(0);
  };

  const handleSkipStart = () => {
    setPlayheadMs(0);
    if (isPlaying) triggerReplay();
  };

  const handleAddAnimation = () => {
    const targetIds =
      selectedIds.length > 0
        ? selectedIds.filter((id) => page.components.some((c) => c.id === id))
        : page.components.some((c) => c.id === targetLayerId)
          ? [targetLayerId]
          : page.components[0]
            ? [page.components[0].id]
            : [];
    if (targetIds.length === 0) return;

    const delay = Math.round(playheadMs / 50) * 50;
    for (const cmpId of targetIds) {
      addAnimation(cmpId, {
        trigger: 'entrance',
        preset: quickPreset,
        durationMs: 700,
        delayMs: delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        direction: 'normal',
        repeat: 1,
        playbackSpeed: 1,
        keyframes: quickPreset === 'custom' ? structuredClone(DEFAULT_CUSTOM_KEYFRAMES) : undefined,
      });
    }
    setSelectedIds(targetIds);
    setExpanded(true);
    triggerReplay();
  };

  const handleAddKeyframeAtPlayhead = () => {
    if (!activeTrack) return;
    const { cmp, anim } = activeTrack;
    const existing =
      anim.keyframes && anim.keyframes.length >= 2
        ? [...anim.keyframes]
        : structuredClone(DEFAULT_CUSTOM_KEYFRAMES);

    const relOffset = Math.max(
      0,
      Math.min(1, Number(((playheadMs - anim.delayMs) / Math.max(1, anim.durationMs)).toFixed(2)))
    );

    const newStep: KeyframeStep = {
      offset: relOffset,
      opacity: 1,
      translateX: 0,
      translateY: 0,
      scale: 1,
      rotate: 0,
      blur: 0,
    };

    const nextKeyframes = [...existing, newStep].sort((a, b) => a.offset - b.offset);
    updateAnimation(cmp.id, anim.id, {
      preset: 'custom',
      keyframes: nextKeyframes,
    });
    setSelectedIds([cmp.id]);
  };

  const handleScrubPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = rulerRef.current;
    if (!el) return;
    const updateAt = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      setPlayheadMs(Math.round((ratio * timelineSpanMs) / 10) * 10);
    };
    updateAt(e.clientX);

    const onMove = (ev: PointerEvent) => updateAt(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startBarDrag = (
    e: React.PointerEvent,
    cmpId: string,
    anim: ComponentAnimation,
    trackEl: HTMLDivElement | null
  ) => {
    e.stopPropagation();
    if (!trackEl) return;
    const startX = e.clientX;
    const initDelay = anim.delayMs;
    const trackW = trackEl.getBoundingClientRect().width;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const deltaMs = (dx / trackW) * timelineSpanMs;
      const nextDelay = Math.max(
        0,
        Math.min(timelineSpanMs - 100, Math.round((initDelay + deltaMs) / 50) * 50)
      );
      updateAnimation(cmpId, anim.id, { delayMs: nextDelay });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startBarResize = (
    e: React.PointerEvent,
    cmpId: string,
    anim: ComponentAnimation,
    trackEl: HTMLDivElement | null
  ) => {
    e.stopPropagation();
    if (!trackEl) return;
    const startX = e.clientX;
    const initDuration = anim.durationMs;
    const trackW = trackEl.getBoundingClientRect().width;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const deltaMs = (dx / trackW) * timelineSpanMs;
      const nextDur = Math.max(100, Math.min(timelineSpanMs, Math.round((initDuration + deltaMs) / 50) * 50));
      updateAnimation(cmpId, anim.id, { durationMs: nextDur });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  useEffect(() => {
    try {
      localStorage.setItem('mendaraa_timeline_h', String(timelineHeight));
      localStorage.setItem('mendaraa_timeline_w', String(timelineSideWidth));
    } catch {
      // ignore
    }
  }, [timelineHeight, timelineSideWidth]);

  const isSideDocked = dock === 'left' || dock === 'right';

  const startResizeSideWidth = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = timelineSideWidth;
    const dir = dock === 'right' ? -1 : 1;
    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(260, Math.min(540, Math.round(startW + (ev.clientX - startX) * dir)));
      setTimelineSideWidth(nextW);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeHeight = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = expanded ? timelineHeight : 76;
    if (!expanded) setExpanded(true);

    const onMove = (ev: PointerEvent) => {
      const delta = startY - ev.clientY;
      const nextH = Math.max(76, Math.min(460, Math.round(startH + delta)));
      setTimelineHeight(nextH);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const secondsCount = Math.round(timelineSpanMs / 1000);
  const playheadPct = Math.min(100, Math.max(0, (playheadMs / timelineSpanMs) * 100));

  return (
    <div
      style={isSideDocked ? { width: timelineSideWidth } : undefined}
      className={`relative flex shrink-0 flex-col bg-[var(--card)] text-xs text-[var(--ink)] ${
        dock === 'right'
          ? 'h-full border-l border-[var(--line)]'
          : dock === 'left'
            ? 'h-full border-r border-[var(--line)]'
            : 'border-t border-[var(--line)]'
      }`}
    >
      {/* Drag-to-Resize Handle (top when bottom-docked, inner vertical edge when side-docked) */}
      {isSideDocked ? (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize animation timeline width"
          title="Drag kiri/kanan untuk ubah lebar Animation Tracks"
          onPointerDown={startResizeSideWidth}
          onDoubleClick={() => setTimelineSideWidth(320)}
          className={`absolute top-0 bottom-0 z-20 w-2 cursor-col-resize transition-colors hover:bg-[var(--accent)]/40 ${
            dock === 'right' ? '-left-1' : '-right-1'
          }`}
        />
      ) : (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize animation timeline height"
          title="Drag atas/bawah untuk ubah tinggi Animation Tracks (double-click untuk reset)"
          onPointerDown={startResizeHeight}
          onDoubleClick={() => {
            setExpanded(true);
            setTimelineHeight(160);
          }}
          className="group absolute -top-1.5 inset-x-0 z-20 flex h-3 cursor-row-resize items-center justify-center transition-colors hover:bg-[var(--accent)]/15"
        >
          <span className="flex h-2.5 w-10 items-center justify-center rounded-full bg-[var(--card)]/90 opacity-60 shadow-2xs ring-1 ring-[var(--line)] transition-all group-hover:opacity-100 group-hover:ring-[var(--accent)]">
            <GripHorizontal className="h-3 w-3 text-[var(--muted)] group-hover:text-[var(--accent)]" />
          </span>
        </div>
      )}
      {/* Transport & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)] hover:text-[var(--accent-text)]"
          >
            <Film className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Animation Tracks</span>
            <span className="rounded-full bg-[var(--well)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
              {tracks.length}
            </span>
            {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>

          {/* Transport Buttons */}
          <div className="flex items-center gap-1 rounded-full bg-[var(--card-2)] p-0.5 text-[var(--ink-2)] ring-1 ring-[var(--line-2)]">
            <button
              type="button"
              onClick={handleSkipStart}
              title="Skip to 0.00s"
              aria-label="Skip to start"
              className="rounded-full p-1 transition-colors hover:bg-[var(--well)] hover:text-[var(--ink)]"
            >
              <SkipBack className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handlePlayToggle}
              title={isPlaying ? 'Pause' : 'Play'}
              aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
              className="rounded-full bg-[var(--accent)] p-1 text-white transition-colors hover:bg-[var(--accent-hi)]"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-0.5" />}
            </button>
            <button
              type="button"
              onClick={handleStop}
              title="Stop & Reset"
              aria-label="Stop animation"
              className="rounded-full p-1 transition-colors hover:bg-[var(--well)] hover:text-[var(--ink)]"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setLoopPlayback((l) => !l)}
              title="Loop timeline"
              aria-label="Toggle loop"
              className={`rounded-full p-1 transition-colors ${
                loopPlayback
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'hover:bg-[var(--well)] hover:text-[var(--ink)]'
              }`}
            >
              <Repeat className="h-3 w-3" />
            </button>
          </div>

          <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ink-2)]">
            {(playheadMs / 1000).toFixed(2)}s{' '}
            <span className="text-[var(--muted)]">/ {(timelineSpanMs / 1000).toFixed(0)}s</span>
          </span>

          <select
            aria-label="Timeline duration"
            value={timelineSpanMs}
            onChange={(e) => setTimelineSpanMs(Number(e.target.value))}
            className="rounded-md border border-[var(--line-2)] bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-2)]"
          >
            <option value={5000}>5s</option>
            <option value={8000}>8s</option>
            <option value={12000}>12s</option>
          </select>
        </div>

        {/* Quick Keyframe & Add Animation Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTrack && (
            <button
              type="button"
              onClick={handleAddKeyframeAtPlayhead}
              title="Insert custom keyframe at current playhead"
              className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--line-2)] bg-white px-2.5 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--card-2)]"
            >
              <Diamond className="h-3 w-3 text-[var(--accent)]" />
              <span>+ Keyframe</span>
            </button>
          )}

          {page.components.length > 0 && (
            <div className="flex items-center gap-1">
              <select
                aria-label="Target layer for animation"
                value={selectedIds[0] || targetLayerId || page.components[0]?.id}
                onChange={(e) => {
                  setTargetLayerId(e.target.value);
                  setSelectedIds([e.target.value]);
                }}
                className="h-7 max-w-28 rounded-lg border border-[var(--line-2)] bg-white px-2 text-[11px] font-medium"
              >
                {page.components.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getComponentDisplayLabel(c)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Animation effect preset"
                value={quickPreset}
                onChange={(e) => setQuickPreset(e.target.value as AnimationPreset)}
                className="h-7 rounded-lg border border-[var(--line-2)] bg-white px-2 text-[11px] font-medium"
              >
                {Object.entries(ANIMATION_PRESET_LABELS)
                  .filter(([k]) => k !== 'none')
                  .map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={handleAddAnimation}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--accent)] px-3 text-[11px] font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hi)]"
              >
                <Plus className="h-3 w-3" />
                <span>Add</span>
              </button>
            </div>
          )}

          {/* Quick Dock Switcher & Hide Button */}
          {(onChangeDock || onHide) && (
            <div className="flex items-center gap-0.5 border-l border-[var(--line)] pl-1.5">
              {onChangeDock && (
                <>
                  <button
                    type="button"
                    onClick={() => onChangeDock('bottom')}
                    title="Taruh Animation Tracks di bawah"
                    className={`rounded-md p-1 transition ${
                      dock === 'bottom'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <PanelBottom className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDock('left')}
                    title="Taruh Animation Tracks di samping kiri"
                    className={`rounded-md p-1 transition ${
                      dock === 'left'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <PanelLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeDock('right')}
                    title="Taruh Animation Tracks di samping kanan"
                    className={`rounded-md p-1 transition ${
                      dock === 'right'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--muted)] hover:bg-[var(--well)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <PanelRight className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              {onHide && (
                <button
                  type="button"
                  onClick={onHide}
                  title="Sembunyikan Animation Tracks"
                  aria-label="Hide animation tracks"
                  className="rounded-md p-1 text-[var(--muted)] transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full-Width / Side-Docked Multi-Track Sequencer */}
      {(expanded || isSideDocked) && (
        <div
          style={isSideDocked ? undefined : { height: timelineHeight }}
          className={`${isSideDocked ? 'min-h-0 flex-1' : ''} overflow-y-auto border-t border-[var(--line)] px-3 pb-2.5`}
        >
          {/* Sticky Scrubbable Time Ruler */}
          <div className="sticky top-0 z-10 mb-1.5 flex items-center bg-[var(--card)] pt-2 pb-1">
            <div className="w-48 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              Layer / Effect
            </div>
            <div
              ref={rulerRef}
              onPointerDown={handleScrubPointer}
              className="relative flex h-5 flex-1 cursor-ew-resize items-end rounded bg-[var(--well)]/70 text-[9.5px] font-medium text-[var(--muted)] select-none"
            >
              {Array.from({ length: secondsCount + 1 }, (_, sec) => (
                <div
                  key={sec}
                  className="flex-1 border-l border-[var(--line-2)] pl-1 leading-tight last:flex-none"
                >
                  {sec}s
                </div>
              ))}
              <div
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--accent)]"
                style={{ left: `${playheadPct}%` }}
              >
                <span className="absolute -left-1.5 -top-0.5 h-2.5 w-3.5 rounded-b-sm bg-[var(--accent)]" />
              </div>
            </div>
          </div>

          {tracks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--line-2)] bg-[var(--bg)]/50 py-5 text-center text-[11px] text-[var(--muted)]">
              {page.components.length === 0
                ? 'Add an element from the left toolbox to animate it.'
                : 'Select an object on canvas (or click + Add above) to configure its animation in the left sidebar.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {tracks.map(({ key, cmp, anim }, trackIdx) => {
                const leftPct = Math.min(96, (anim.delayMs / timelineSpanMs) * 100);
                const widthPct = Math.max(
                  3.5,
                  Math.min(100 - leftPct, (anim.durationMs / timelineSpanMs) * 100)
                );
                const isTrackSelected = activeTrack?.key === key;
                const displayLabel = getComponentDisplayLabel(cmp);
                const barColor =
                  anim.trackColor ||
                  (isTrackSelected ? DEFAULT_SELECTED_TRACK_COLOR : DEFAULT_TRACK_COLOR);
                const isColorPickerOpen = colorPickerTrackKey === key;
                const openUpward = tracks.length > 2 && trackIdx >= tracks.length - 2;

                return (
                  <div
                    key={key}
                    onClick={() => {
                      setSelectedTrackKey(key);
                      setSelectedIds([cmp.id]);
                    }}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 transition-colors ${
                      isTrackSelected ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--card-2)]'
                    }`}
                  >
                    <div className="flex w-46 shrink-0 items-center justify-between gap-1.5">
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <ComponentTypeIconBadge cmp={cmp} active={isTrackSelected} />
                        <div className="min-w-0 flex-1">
                          <div
                            title={displayLabel}
                            className="truncate text-[11px] font-semibold text-[var(--ink)]"
                          >
                            {displayLabel}
                          </div>
                          <div className="truncate text-[9.5px] text-[var(--muted)]">
                            {ANIMATION_PRESET_LABELS[anim.preset]} · {anim.trigger}
                          </div>
                        </div>
                      </div>

                      <div
                        className="relative flex shrink-0 items-center gap-0.5"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label="Ubah warna track animasi"
                          title="Ganti warna track (warm flat color)"
                          onClick={() =>
                            setColorPickerTrackKey(isColorPickerOpen ? null : key)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded-md border border-[var(--line)] bg-white transition hover:border-[var(--line-2)]"
                        >
                          <span
                            className="h-3 w-3 rounded-full shadow-inner"
                            style={{ backgroundColor: barColor }}
                          />
                        </button>

                        {isColorPickerOpen && (
                          <div
                            className={`absolute right-0 z-30 w-40 rounded-xl border border-[var(--line-2)] bg-white p-2 shadow-lg ${
                              openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                            }`}
                          >
                            <div className="mb-1.5 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                              Warna Track
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {WARM_TRACK_COLORS.map((swatch) => {
                                const isCurrent =
                                  barColor.toLowerCase() === swatch.hex.toLowerCase();
                                return (
                                  <button
                                    key={swatch.id}
                                    type="button"
                                    title={swatch.label}
                                    aria-label={`Pilih warna ${swatch.label}`}
                                    onClick={() => {
                                      updateAnimation(cmp.id, anim.id, {
                                        trackColor: swatch.hex,
                                      });
                                      setColorPickerTrackKey(null);
                                    }}
                                    className={`h-6 w-6 rounded-lg transition hover:scale-110 ${
                                      isCurrent
                                        ? 'ring-2 ring-[var(--ink)] ring-offset-1'
                                        : 'ring-1 ring-black/10'
                                    }`}
                                    style={{ backgroundColor: swatch.hex }}
                                  />
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          aria-label="Delete animation track"
                          onClick={() => deleteAnimation(cmp.id, anim.id)}
                          className="rounded p-1 text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)]"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div className="relative h-6 flex-1 rounded bg-[var(--well)]">
                      <div
                        className="pointer-events-none absolute top-0 bottom-0 z-20 w-px bg-[var(--accent)]/70"
                        style={{ left: `${playheadPct}%` }}
                      />

                      <div
                        onPointerDown={(e) =>
                          startBarDrag(
                            e,
                            cmp.id,
                            anim,
                            e.currentTarget.parentElement as HTMLDivElement
                          )
                        }
                        className={`group absolute top-0.5 bottom-0.5 flex cursor-grab items-center justify-between rounded px-2 text-[9.5px] font-semibold text-white shadow-xs transition-shadow active:cursor-grabbing ${
                          isTrackSelected ? 'ring-2 ring-[#D9653B]/50 ring-offset-1' : ''
                        }`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: barColor,
                        }}
                      >
                        <span className="truncate">{anim.durationMs}ms</span>

                        {anim.keyframes &&
                          anim.keyframes.map((kf, kfIdx) => (
                            <span
                              key={kfIdx}
                              title={`Keyframe ${Math.round(kf.offset * 100)}%`}
                              className="pointer-events-none absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#5c3d2e] bg-amber-200"
                              style={{ left: `${kf.offset * 100}%` }}
                            />
                          ))}

                        <div
                          onPointerDown={(e) =>
                            startBarResize(
                              e,
                              cmp.id,
                              anim,
                              e.currentTarget.parentElement?.parentElement as HTMLDivElement
                            )
                          }
                          title="Drag to resize duration"
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize rounded-r hover:bg-black/20"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
