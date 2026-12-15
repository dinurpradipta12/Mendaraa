/**
 * Browser HTML sanitizer following Modern Web Guidance:
 * Uses native Sanitizer API (Element.prototype.setHTML) when supported,
 * with code-split DOMPurify fallback matching native strict allowlist semantics.
 */

const ALLOWED_ELEMENTS = [
  'p',
  'br',
  'b',
  'i',
  'strong',
  'em',
  'u',
  's',
  'span',
  'div',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'a',
  'img',
];

const ALLOWED_ATTRIBUTES = ['class', 'href', 'src', 'alt', 'title', 'target', 'rel'];

let domPurifyPromise: Promise<{
  sanitize: (dirty: string, cfg?: Record<string, unknown>) => string;
}> | null = null;

function loadDOMPurify() {
  domPurifyPromise ??= import('dompurify').then((mod) => mod.default ?? mod);
  return domPurifyPromise;
}

export async function safeSetHTML(el: Element, html: string): Promise<void> {
  if ('setHTML' in Element.prototype) {
    (el as Element & { setHTML: (h: string, opts?: unknown) => void }).setHTML(html, {
      sanitizer: {
        elements: ALLOWED_ELEMENTS,
        attributes: ALLOWED_ATTRIBUTES,
      },
    });
    return;
  }

  const DOMPurify = await loadDOMPurify();
  el.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_ELEMENTS, '#text'],
    ALLOWED_ATTR: ALLOWED_ATTRIBUTES,
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: false,
  });
}
