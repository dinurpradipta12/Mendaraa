const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export interface ParsedYouTubeResult {
  valid: boolean;
  videoId: string | null;
  embedUrl: string | null;
  error?: string;
}

/**
 * Validates YouTube URLs and returns a privacy-enhanced youtube-nocookie.com embed URL.
 * Rejects arbitrary origins and unsafe protocols.
 */
export function parseYouTubeUrl(rawUrl: string): ParsedYouTubeResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, videoId: null, embedUrl: null, error: 'URL is empty' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, videoId: null, embedUrl: null, error: 'Invalid URL format' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, videoId: null, embedUrl: null, error: 'Only HTTP(S) URLs are supported' };
  }

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    if (parsed.pathname === '/watch') {
      videoId = parsed.searchParams.get('v');
    } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] ?? null;
    }
  } else {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      error: 'URL must be from youtube.com or youtu.be',
    };
  }

  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return {
      valid: false,
      videoId: null,
      embedUrl: null,
      error: 'Could not extract a valid 11-character YouTube video ID',
    };
  }

  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&enablejsapi=1`;
  return { valid: true, videoId, embedUrl };
}
