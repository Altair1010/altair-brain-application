// src/lib/normalize.ts — pure helpers; no DB, no side-effects.

/** Lowercase, trim, collapse whitespace, strip leading #, cut to 32 chars. */
export function normalizeTag(raw: string): string {
  let s = raw.trim().toLowerCase();
  s = s.replace(/^#+/, '');        // strip leading #
  s = s.replace(/\s+/g, ' ').trim(); // collapse internal whitespace
  return s.slice(0, 32);
}

/** Accept only http/https; strip utm_* params; enforce ≤2048 chars. Returns null if invalid. */
export function normalizeUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_')) url.searchParams.delete(key);
  }

  const result = url.toString();
  return result.length <= 2048 ? result : null;
}

/** First line of text, trimmed, sliced to 120 chars. */
export function titleFrom(text: string): string {
  const firstLine = text.split('\n')[0]?.trim() ?? '';
  return firstLine.slice(0, 120);
}
