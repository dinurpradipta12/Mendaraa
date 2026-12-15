import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Scissors } from 'lucide-react';
import type { AudioConfig } from '../../core/document/schema';
import { parseYouTubeUrl } from '../../core/utils/youtube';
import {
  buildYouTubeAudioEmbedUrl,
  formatAudioTime,
} from '../../components/renderer/BackgroundAudioPlayer';

function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  if (trimmed.includes(':')) {
    const [mStr, sStr] = trimmed.split(':');
    const m = Number(mStr);
    const s = Number(sStr);
    if (Number.isFinite(m) && Number.isFinite(s) && m >= 0 && s >= 0) {
      return Math.floor(m * 60 + s);
    }
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

interface AudioSegmentEditorProps {
  audio: AudioConfig;
  onUpdate: (patch: Partial<AudioConfig>) => void;
}

const WAVEFORM_BARS = [
  28, 52, 40, 74, 88, 62, 46, 80, 95, 70, 54, 68, 84, 92, 60, 44,
  72, 86, 66, 50, 78, 94, 64, 48, 76, 82, 58, 42, 68, 80, 52, 34,
];

export function AudioSegmentEditor({ audio, onUpdate }: AudioSegmentEditorProps) {
  const previewAudioRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(audio.startSeconds ?? 0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const isYouTube = audio.sourceType === 'youtube';
  const yt = isYouTube && audio.youtubeUrl ? parseYouTubeUrl(audio.youtubeUrl) : null;
  const hasSource = isYouTube ? Boolean(yt?.valid) : Boolean(audio.audioUrl);

  const startSec = Math.max(0, Math.floor(audio.startSeconds ?? 0));
  const endSec = audio.endSeconds && audio.endSeconds > startSec ? Math.floor(audio.endSeconds) : 0;
  const maxTimeline = isYouTube ? Math.max(300, endSec + 30, startSec + 60) : Math.max(1, Math.floor(duration || 180));
  const effectiveEnd = endSec > startSec ? endSec : maxTimeline;

  // Stop preview audio when track URL or source changes
  useEffect(() => {
    setPreviewPlaying(false);
    setDuration(0);
    setCurrentTime(audio.startSeconds ?? 0);
    previewAudioRef.current?.pause();
  }, [audio.audioUrl, audio.youtubeUrl, audio.sourceType]);

  // Keep audio element volume synced
  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.volume = Math.max(0, Math.min(1, audio.volume));
    }
  }, [audio.volume]);

  const toggleSegmentPreview = () => {
    if (!hasSource) return;
    if (isYouTube) {
      setPreviewPlaying((p) => !p);
      return;
    }
    const el = previewAudioRef.current;
    if (!el) return;
    if (previewPlaying) {
      el.pause();
      setPreviewPlaying(false);
    } else {
      try {
        el.currentTime = startSec;
      } catch {
        // ignore
      }
      el.volume = Math.max(0, Math.min(1, audio.volume));
      el.play()
        .then(() => setPreviewPlaying(true))
        .catch(() => setPreviewPlaying(false));
    }
  };

  if (!hasSource) return null;

  const startPct = Math.min(100, (startSec / maxTimeline) * 100);
  const endPct = Math.min(100, (effectiveEnd / maxTimeline) * 100);
  const playheadPct = Math.min(100, (currentTime / maxTimeline) * 100);

  const ytPreviewUrl =
    isYouTube && previewPlaying
      ? buildYouTubeAudioEmbedUrl(audio.youtubeUrl, {
          autoplay: true,
          loop: false,
          muted: false,
          startSeconds: startSec,
          endSeconds: endSec || undefined,
        })
      : null;

  return (
    <div className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--card-2)]/65 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink)]">
          <Scissors className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Potongan Lagu (Clip)</span>
        </div>
        {(startSec > 0 || endSec > 0) && (
          <button
            type="button"
            onClick={() => {
              onUpdate({ startSeconds: 0, endSeconds: undefined });
              setCurrentTime(0);
            }}
            title="Reset ke lagu penuh"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Full</span>
          </button>
        )}
      </div>

      {/* Hidden HTML5 Audio for duration detection & live clip auditioning */}
      {!isYouTube && audio.audioUrl && (
        <audio
          ref={previewAudioRef}
          src={audio.audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setDuration(d);
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setCurrentTime(el.currentTime);
            if (endSec > startSec && el.currentTime >= endSec) {
              if (audio.loop) {
                el.currentTime = startSec;
              } else {
                el.pause();
                el.currentTime = startSec;
                setPreviewPlaying(false);
              }
            }
          }}
          onEnded={() => setPreviewPlaying(false)}
        />
      )}

      {/* Visual Waveform Segment Bar */}
      <div className="relative h-12 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--card)] px-2 py-1.5">
        {/* Highlighted selected clip region */}
        <div
          className="pointer-events-none absolute inset-y-0 bg-[var(--accent)]/15 border-x border-[var(--accent)]/60"
          style={{
            left: `${startPct}%`,
            width: `${Math.max(2, endPct - startPct)}%`,
          }}
        />
        {/* Live playhead */}
        {previewPlaying && !isYouTube && (
          <div
            className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-[var(--accent)]"
            style={{ left: `${playheadPct}%` }}
          />
        )}
        {/* Stylized waveform bars */}
        <div className="relative flex h-full items-center justify-between gap-[2px]">
          {WAVEFORM_BARS.map((h, i) => {
            const barPct = (i / (WAVEFORM_BARS.length - 1)) * 100;
            const inRange = barPct >= startPct && barPct <= endPct;
            return (
              <span
                key={i}
                className={`w-1 rounded-full transition-colors ${
                  inRange ? 'bg-[var(--accent)]' : 'bg-[var(--line-2)]'
                }`}
                style={{ height: `${h}%` }}
              />
            );
          })}
        </div>
      </div>

      {/* Start & End Sliders */}
      <div className="space-y-2">
        <label className="block text-[10.5px]">
          <div className="flex items-center justify-between text-[var(--ink-2)]">
            <span className="font-semibold">Mulai dari</span>
            <span className="font-mono font-semibold text-[var(--ink)]">
              {formatAudioTime(startSec)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(10, endSec > 0 ? endSec - 1 : maxTimeline - 1)}
            step={1}
            value={startSec}
            onChange={(e) => {
              const nextStart = Number(e.target.value);
              onUpdate({
                startSeconds: nextStart,
                ...(endSec > 0 && endSec <= nextStart ? { endSeconds: nextStart + 10 } : {}),
              });
              setCurrentTime(nextStart);
              if (previewAudioRef.current && previewPlaying) {
                previewAudioRef.current.currentTime = nextStart;
              }
            }}
            className="mt-0.5 w-full accent-[var(--accent)]"
          />
        </label>

        <label className="block text-[10.5px]">
          <div className="flex items-center justify-between text-[var(--ink-2)]">
            <span className="font-semibold">Sampai</span>
            <span className="font-mono font-semibold text-[var(--ink)]">
              {endSec > startSec ? formatAudioTime(endSec) : 'Selesai'}
            </span>
          </div>
          <input
            type="range"
            min={startSec + 1}
            max={maxTimeline}
            step={1}
            value={effectiveEnd}
            onChange={(e) => {
              const val = Number(e.target.value);
              onUpdate({
                endSeconds: val >= maxTimeline ? undefined : val,
              });
            }}
            className="mt-0.5 w-full accent-[var(--accent)]"
          />
        </label>

        {/* Exact MM:SS Inputs */}
        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          <label className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1">
            <span className="block text-[9px] font-semibold uppercase text-[var(--muted)]">
              Start (MM:SS)
            </span>
            <input
              type="text"
              defaultValue={formatAudioTime(startSec)}
              key={`start-${startSec}`}
              onBlur={(e) => {
                const parsed = parseTimeInput(e.target.value);
                if (parsed !== null) {
                  onUpdate({
                    startSeconds: parsed,
                    ...(endSec > 0 && endSec <= parsed ? { endSeconds: undefined } : {}),
                  });
                }
              }}
              placeholder="00:00"
              className="w-full bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none"
            />
          </label>
          <label className="rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1">
            <span className="block text-[9px] font-semibold uppercase text-[var(--muted)]">
              End (MM:SS)
            </span>
            <input
              type="text"
              defaultValue={endSec > startSec ? formatAudioTime(endSec) : ''}
              key={`end-${endSec}`}
              onBlur={(e) => {
                if (!e.target.value.trim()) {
                  onUpdate({ endSeconds: undefined });
                  return;
                }
                const parsed = parseTimeInput(e.target.value);
                if (parsed !== null && parsed > startSec) {
                  onUpdate({ endSeconds: parsed });
                }
              }}
              placeholder="Selesai"
              className="w-full bg-transparent font-mono text-[11px] font-semibold text-[var(--ink)] outline-none placeholder:font-sans placeholder:font-normal placeholder:text-[var(--muted)]"
            />
          </label>
        </div>
      </div>

      {/* Live Segment Audition Button */}
      <button
        type="button"
        onClick={toggleSegmentPreview}
        className={`flex h-8 w-full items-center justify-center gap-1.5 rounded-xl text-[11px] font-semibold transition ${
          previewPlaying
            ? 'bg-[var(--accent)] text-white shadow-xs'
            : 'border border-[var(--line-2)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
        }`}
      >
        {previewPlaying ? (
          <>
            <Pause className="h-3.5 w-3.5" />
            <span>Stop Tes Potongan ({formatAudioTime(currentTime)})</span>
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5" />
            <span>
              Tes Potongan ({formatAudioTime(startSec)} –{' '}
              {endSec > startSec ? formatAudioTime(endSec) : 'Akhir'})
            </span>
          </>
        )}
      </button>

      {/* Hidden YouTube preview player when auditioning a YouTube clip */}
      {ytPreviewUrl && (
        <iframe
          key={ytPreviewUrl}
          title="YouTube Clip Preview"
          src={ytPreviewUrl}
          className="h-0 w-0 opacity-0"
          allow="autoplay; encrypted-media"
        />
      )}
    </div>
  );
}
