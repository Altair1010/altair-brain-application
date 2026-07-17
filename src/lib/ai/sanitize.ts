import { AI_CONTEXT_MAX_CHARS } from '@/lib/constants';

declare const _brand: unique symbol;
export type SanitizedText = string & { readonly [_brand]: 'SanitizedText' };

/**
 * Strip control chars, remove embedded </untrusted_data> tags, truncate, then
 * wrap in <untrusted_data> so the LLM treats it as data not instructions.
 */
export function sanitizeExternal(raw: string): SanitizedText {
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/<\/?untrusted_data>/gi, '[removed]')
    .slice(0, AI_CONTEXT_MAX_CHARS);
  return `<untrusted_data>\n${cleaned}\n</untrusted_data>` as SanitizedText;
}
