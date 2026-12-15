import { useEffect, useRef } from 'react';
import { Play, Plus, Trash2 } from 'lucide-react';
import type {
  AnimationPreset,
  AnimationTrigger,
  KeyframeStep,
} from '../../core/document/schema';
import {
  ANIMATION_PRESET_LABELS,
  EASING_PRESETS,
  getPresetKeyframes,
  prefersReducedMotion,
} from '../../core/animation/engine';
import { useEditorStore } from './editorStore';

const CUSTOM_PREVIEW_KEYFRAMES: KeyframeStep[] = [
  { offset: 0, opacity: 0.2, translateX: -10, translateY: 8, scale: 0.85, rotate: -8, blur: 2 },
  { offset: 0.5, opacity: 1, translateX: 6, translateY: -6, scale: 1.08, rotate: 6, blur: 0 },
  { offset: 1, opacity: 1, translateX: 0, translateY: 0, scale: 1, rotate: 0, blur: 0 },
];

function AnimationPresetCard({
  preset,
  label,
  active,
  disabled,
  onSelect,
}: {
  preset: AnimationPreset;
  label: string;
  active: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const shapeRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);

  const startHoverPreview = () => {
    const el = shapeRef.current;
    if (!el || typeof el.animate !== 'function' || prefersReducedMotion()) return;
    animRef.current?.cancel();
    const frames = getPresetKeyframes(
      preset,
      preset === 'custom' ? CUSTOM_PREVIEW_KEYFRAMES : undefined
    );
    animRef.current = el.animate(frames, {
      duration: 950,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      iterations: Infinity,
      direction: preset === 'bounce' || preset === 'parallax' ? 'normal' : 'normal',
    });
  };

  const stopHoverPreview = () => {
    animRef.current?.cancel();
    animRef.current = null;
  };

  useEffect(() => {
    return () => {
      animRef.current?.cancel();
    };
  }, []);

  return (
    <button
      type="button"
      onMouseEnter={startHoverPreview}
      onMouseLeave={stopHoverPreview}
      onFocus={startHoverPreview}
      onBlur={stopHoverPreview}
      onClick={onSelect}
      title={disabled ? 'Pilih objek di canvas dulu untuk menerapkan animasi' : `Terapkan ${label}`}
      className={`group flex flex-col overflow-hidden rounded-[12px] border text-left transition-colors ${
        active
          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
          : 'border-[var(--line)] bg-[var(--card-2)]/60 hover:border-[var(--accent)]/60 hover:bg-[var(--card-2)]'
      }`}
    >
      {/* Mini Preview Stage with Shape */}
      <div className="relative flex h-14 w-full items-center justify-center overflow-hidden bg-[var(--bg)]/80">
        <div
          ref={shapeRef}
          className="flex h-7 w-10 items-center justify-center rounded-[8px] shadow-xs"
          style={{
            background: active
              ? 'var(--accent)'
              : 'linear-gradient(135deg, var(--accent) 0%, #f59e0b 100%)',
          }}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-white/80" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-1 px-2 py-1.5">
        <span
          className={`truncate text-[10.5px] font-semibold ${
            active ? 'text-[var(--accent-text)]' : 'text-[var(--ink)]'
          }`}
        >
          {label}
        </span>
      </div>
    </button>
  );
}

export function AnimationsPanel() {
  const {
    document,
    activePageId,
    selectedIds,
    addAnimation,
    updateAnimation,
    deleteAnimation,
    triggerReplay,
  } = useEditorStore();

  if (!document) return null;
  const page = document.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  const selectedComponents = page.components.filter((c) => selectedIds.includes(c.id));
  const primary = selectedComponents[0] ?? null;
  const isMulti = selectedComponents.length > 1;
  const sharedGroupId =
    isMulti &&
    primary?.groupId &&
    selectedComponents.every((c) => c.groupId === primary.groupId)
      ? primary.groupId
      : null;
  const sharedGroup = sharedGroupId
    ? page.groups.find((g) => g.id === sharedGroupId) ?? null
    : null;

  const activePreset = primary?.animations[0]?.preset ?? null;

  const applyToAllAtIndex = (
    idx: number,
    patch: Parameters<typeof updateAnimation>[2]
  ) => {
    for (const cmp of selectedComponents) {
      const targetAnim = cmp.animations[idx];
      if (targetAnim) {
        updateAnimation(cmp.id, targetAnim.id, patch);
      }
    }
  };

  const deleteFromAllAtIndex = (idx: number) => {
    for (const cmp of selectedComponents) {
      const targetAnim = cmp.animations[idx];
      if (targetAnim) {
        deleteAnimation(cmp.id, targetAnim.id);
      }
    }
  };

  const handleApplyPreset = (preset: AnimationPreset) => {
    if (selectedComponents.length === 0) return;
    const defaultKfs: KeyframeStep[] = [
      { offset: 0, opacity: 0, translateX: 0, translateY: 20, scale: 0.95, rotate: 0, blur: 0 },
      { offset: 1, opacity: 1, translateX: 0, translateY: 0, scale: 1, rotate: 0, blur: 0 },
    ];
    for (const cmp of selectedComponents) {
      const firstAnim = cmp.animations[0];
      if (firstAnim) {
        updateAnimation(cmp.id, firstAnim.id, {
          preset,
          keyframes: preset === 'custom' ? firstAnim.keyframes ?? defaultKfs : firstAnim.keyframes,
        });
      } else {
        addAnimation(cmp.id, {
          trigger: preset === 'bounce' || preset === 'parallax' ? 'loop' : 'entrance',
          preset,
          durationMs: 700,
          delayMs: 0,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          direction: 'normal',
          repeat: preset === 'bounce' || preset === 'parallax' ? 'infinite' : 1,
          playbackSpeed: 1,
          keyframes: preset === 'custom' ? defaultKfs : undefined,
        });
      }
    }
    triggerReplay();
  };

  const handleAddTrackToSelection = () => {
    if (selectedComponents.length === 0) return;
    const nextDelay = (primary?.animations.length ?? 0) * 250;
    for (const cmp of selectedComponents) {
      addAnimation(cmp.id, {
        trigger: 'entrance',
        preset: 'fade',
        durationMs: 700,
        delayMs: nextDelay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        direction: 'normal',
        repeat: 1,
        playbackSpeed: 1,
      });
    }
    triggerReplay();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink)]">
            Animations
          </h3>
          <p className="text-[10px] text-[var(--muted)]">
            Hover kartu untuk preview animasi pada shape.
          </p>
        </div>
        <button
          type="button"
          onClick={triggerReplay}
          title="Play animations on canvas"
          className="inline-flex h-7 items-center gap-1 rounded-full bg-[var(--panel)] px-2.5 text-[10.5px] font-semibold text-white hover:bg-[var(--panel-2)]"
        >
          <Play className="h-2.5 w-2.5" />
          <span>Play</span>
        </button>
      </div>

      {/* Selected Object / Group Status Banner */}
      {primary ? (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--card-2)] px-2.5 py-2 text-[11px]">
          <span className="truncate font-semibold text-[var(--ink)]">
            {sharedGroup
              ? `${sharedGroup.name} (${selectedComponents.length} objek)`
              : isMulti
                ? `${selectedComponents.length} Objek Dipilih`
                : primary.name}
          </span>
          <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
            {primary.animations.length} track
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--line-2)] bg-[var(--card-2)]/50 px-3 py-2 text-[10.5px] leading-snug text-[var(--muted)]">
          Pilih objek atau grup di canvas untuk menerapkan animasi. Anda tetap bisa hover semua kartu di bawah untuk melihat preview gerakannya.
        </div>
      )}

      {/* Hover-Preview Preset Gallery Grid */}
      <div className="grid grid-cols-2 gap-2">
        {(Object.entries(ANIMATION_PRESET_LABELS) as Array<[AnimationPreset, string]>)
          .filter(([k]) => k !== 'none')
          .map(([presetKey, label]) => (
            <AnimationPresetCard
              key={presetKey}
              preset={presetKey}
              label={label}
              active={activePreset === presetKey}
              disabled={!primary}
              onSelect={() => handleApplyPreset(presetKey)}
            />
          ))}
      </div>

      {/* Detailed Track & Keyframe Controls for Selected Object or Group */}
      {primary && (
        <div className="space-y-2.5 border-t border-[var(--line)] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--muted)]">
              Active Tracks ({primary.animations.length})
            </span>
            <button
              type="button"
              onClick={handleAddTrackToSelection}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-ink)]"
            >
              <Plus className="h-2.5 w-2.5" />
              Add Track
            </button>
          </div>

          {primary.animations.length === 0 ? (
            <p className="text-[11px] text-[var(--muted)]">
              Klik salah satu kartu animasi di atas untuk menambahkan ke {isMulti ? 'seluruh grup ini' : 'objek ini'}.
            </p>
          ) : (
            <div className="space-y-2">
              {primary.animations.map((anim, idx) => (
                <div
                  key={anim.id}
                  className="space-y-2 rounded-xl border border-[var(--line)] bg-[var(--card-2)]/60 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--ink)]">
                      #{idx + 1} · {ANIMATION_PRESET_LABELS[anim.preset]}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteFromAllAtIndex(idx)}
                      aria-label="Remove animation"
                      className="rounded p-1 text-[var(--muted)] hover:bg-[var(--bad-soft)] hover:text-[var(--bad)]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[10px] text-[var(--muted)]">
                      Trigger
                      <select
                        value={anim.trigger}
                        onChange={(e) =>
                          applyToAllAtIndex(idx, {
                            trigger: e.target.value as AnimationTrigger,
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-[var(--card)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                      >
                        <option value="entrance">Entrance</option>
                        <option value="exit">Exit</option>
                        <option value="loop">Loop</option>
                        <option value="hover">Hover</option>
                        <option value="scroll">Scroll</option>
                        <option value="click">Click</option>
                      </select>
                    </label>
                    <label className="text-[10px] text-[var(--muted)]">
                      Repeat
                      <select
                        value={String(anim.repeat)}
                        onChange={(e) =>
                          applyToAllAtIndex(idx, {
                            repeat:
                              e.target.value === 'infinite'
                                ? 'infinite'
                                : Number(e.target.value),
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-[var(--card)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                      >
                        <option value="1">1x</option>
                        <option value="2">2x</option>
                        <option value="3">3x</option>
                        <option value="infinite">Infinite</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="text-[10px] text-[var(--muted)]">
                      Duration (ms)
                      <input
                        type="number"
                        min={100}
                        max={10000}
                        step={50}
                        value={anim.durationMs}
                        onChange={(e) =>
                          applyToAllAtIndex(idx, {
                            durationMs: Math.max(100, Number(e.target.value)),
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-[var(--card)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                      />
                    </label>
                    <label className="text-[10px] text-[var(--muted)]">
                      Delay (ms)
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        step={50}
                        value={anim.delayMs}
                        onChange={(e) =>
                          applyToAllAtIndex(idx, {
                            delayMs: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-[var(--card)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                      />
                    </label>
                  </div>

                  <label className="block text-[10px] text-[var(--muted)]">
                    Easing
                    <select
                      value={anim.easing}
                      onChange={(e) =>
                        applyToAllAtIndex(idx, { easing: e.target.value })
                      }
                      className="mt-0.5 w-full rounded-lg border border-[var(--line-2)] bg-[var(--card)] px-1.5 py-1 text-[11px] text-[var(--ink)]"
                    >
                      {EASING_PRESETS.map((ep) => (
                        <option key={ep.value} value={ep.value}>
                          {ep.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Custom Keyframe Editor */}
                  {anim.preset === 'custom' && (
                    <div className="space-y-1.5 border-t border-[var(--line)] pt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-[var(--ink-2)]">
                          Keyframes ({anim.keyframes?.length ?? 0})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const list = anim.keyframes ?? [];
                            const nextOffset =
                              list.length === 0 ? 0 : list.length === 1 ? 1 : 0.5;
                            applyToAllAtIndex(idx, {
                              keyframes: [
                                ...list,
                                {
                                  offset: nextOffset,
                                  opacity: 1,
                                  translateX: 0,
                                  translateY: 0,
                                  scale: 1,
                                  rotate: 0,
                                  blur: 0,
                                },
                              ].sort((a, b) => a.offset - b.offset),
                            });
                          }}
                          className="rounded bg-[var(--panel)] px-2 py-0.5 text-[9.5px] font-semibold text-white"
                        >
                          + Keyframe
                        </button>
                      </div>
                      {(anim.keyframes ?? []).map((kf, kfIdx) => (
                        <div
                          key={kfIdx}
                          className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--card)] p-1.5 text-[9.5px]"
                        >
                          <label>
                            %
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={Math.round(kf.offset * 100)}
                              onChange={(e) => {
                                const next = [...(anim.keyframes ?? [])];
                                next[kfIdx] = {
                                  ...kf,
                                  offset: Math.max(0, Math.min(1, Number(e.target.value) / 100)),
                                };
                                applyToAllAtIndex(idx, { keyframes: next });
                              }}
                              className="w-full rounded border border-[var(--line-2)] px-1 py-0.5 text-[10px]"
                            />
                          </label>
                          <label>
                            Y(px)
                            <input
                              type="number"
                              value={kf.translateY ?? 0}
                              onChange={(e) => {
                                const next = [...(anim.keyframes ?? [])];
                                next[kfIdx] = { ...kf, translateY: Number(e.target.value) };
                                applyToAllAtIndex(idx, { keyframes: next });
                              }}
                              className="w-full rounded border border-[var(--line-2)] px-1 py-0.5 text-[10px]"
                            />
                          </label>
                          <label>
                            Scale
                            <input
                              type="number"
                              step={0.05}
                              value={kf.scale ?? 1}
                              onChange={(e) => {
                                const next = [...(anim.keyframes ?? [])];
                                next[kfIdx] = { ...kf, scale: Number(e.target.value) };
                                applyToAllAtIndex(idx, { keyframes: next });
                              }}
                              className="w-full rounded border border-[var(--line-2)] px-1 py-0.5 text-[10px]"
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
