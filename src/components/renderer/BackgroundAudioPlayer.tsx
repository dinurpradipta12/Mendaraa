import { useEffect, useRef } from 'react';
import type { AudioConfig } from '../../core/document/schema';
import { parseYouTubeUrl } from '../../core/utils/youtube';

export function formatAudioTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildYouTubeAudioEmbedUrl(
  youtubeUrl: string,
  opts: {
    autoplay: boolean;
    loop: boolean;
    muted: boolean;
    startSeconds?: number;
    endSeconds?: number;
  }
): string | null {
  const yt = parseYouTubeUrl(youtubeUrl);
  if (!yt.valid || !yt.embedUrl || !yt.videoId) return null;
  const params = new URLSearchParams();
  params.set('autoplay', opts.autoplay ? '1' : '0');
  params.set('mute', opts.muted ? '1' : '0');
  if (opts.loop) {
    params.set('loop', '1');
    params.set('playlist', yt.videoId);
  }
  const start = Math.max(0, Math.floor(opts.startSeconds ?? 0));
  if (start > 0) {
    params.set('start', String(start));
  }
  const end = opts.endSeconds ? Math.floor(opts.endSeconds) : 0;
  if (end > start) {
    params.set('end', String(end));
  }
  const sep = yt.embedUrl.includes('?') ? '&' : '?';
  return `${yt.embedUrl}${sep}${params.toString()}`;
}

interface BackgroundAudioPlayerProps {
  audio: AudioConfig;
  active: boolean;
  playing: boolean;
  muted: boolean;
  onPlayingChange?: (playing: boolean) => void;
}

/**
 * Unified background music engine supporting Audio Files, Direct URLs, and YouTube
 * with exact Start/End segment trimming and looping.
 */
export function BackgroundAudioPlayer({
  audio,
  active,
  playing,
  muted,
  onPlayingChange,
}: BackgroundAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const startSec = Math.max(0, audio.startSeconds ?? 0);
  const endSec = audio.endSeconds && audio.endSeconds > startSec ? audio.endSeconds : 0;
  const isDirectAudio = audio.sourceType !== 'youtube' && Boolean(audio.audioUrl);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !isDirectAudio) return;
    el.volume = Math.max(0, Math.min(1, audio.volume));
    el.muted = muted;
  }, [audio.volume, muted, isDirectAudio]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !isDirectAudio) return;

    if (!active || !audio.enabled || !playing) {
      el.pause();
      return;
    }

    const playFromSegment = () => {
      if (el.currentTime < startSec || (endSec > 0 && el.currentTime >= endSec - 0.1)) {
        try {
          el.currentTime = startSec;
        } catch {
          // ignore if metadata not loaded yet
        }
      }
      el.volume = Math.max(0, Math.min(1, audio.volume));
      el.muted = muted;
      el.play().catch(() => {
        onPlayingChange?.(false);
      });
    };

    if (el.readyState >= 1) {
      playFromSegment();
    } else {
      const onLoaded = () => playFromSegment();
      el.addEventListener('loadedmetadata', onLoaded, { once: true });
      return () => el.removeEventListener('loadedmetadata', onLoaded);
    }
  }, [active, audio.enabled, audio.audioUrl, audio.volume, playing, muted, startSec, endSec, isDirectAudio, onPlayingChange]);

  if (!active || !audio.enabled) return null;

  if (isDirectAudio) {
    return (
      <audio
        ref={audioRef}
        src={audio.audioUrl}
        loop={audio.loop && endSec === 0}
        muted={muted}
        preload="metadata"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (endSec > 0 && el.currentTime >= endSec) {
            if (audio.loop) {
              el.currentTime = startSec;
              el.play().catch(() => {});
            } else {
              el.pause();
              el.currentTime = startSec;
              onPlayingChange?.(false);
            }
          }
        }}
        onEnded={() => {
          if (audio.loop) {
            const el = audioRef.current;
            if (el) {
              el.currentTime = startSec;
              el.play().catch(() => {});
            }
          } else {
            onPlayingChange?.(false);
          }
        }}
      />
    );
  }

  if (audio.sourceType === 'youtube' && playing) {
    const embedSrc = buildYouTubeAudioEmbedUrl(audio.youtubeUrl, {
      autoplay: true,
      loop: audio.loop,
      muted,
      startSeconds: startSec,
      endSeconds: endSec || undefined,
    });
    if (!embedSrc) return null;
    return (
      <iframe
        key={`${embedSrc}`}
        title="Background YouTube Music"
        src={embedSrc}
        className="pointer-events-none fixed bottom-20 right-4 h-0 w-0 opacity-0"
        allow="autoplay; encrypted-media"
      />
    );
  }

  return null;
}
