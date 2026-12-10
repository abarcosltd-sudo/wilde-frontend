/**
 * What The Spark reads: the latest part of the work, as plain text. Only this
 * much leaves the app, and the server refuses more.
 */
export const MAX_EXCERPT_CHARS = 8_000;

const htmlToText = (html: string) => html
  .replace(/<\/?(p|div|li|ul|ol|h[1-6]|br|blockquote)\b[^>]*>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  // Last, so "&amp;lt;" stays the four characters the writer typed.
  .replace(/&amp;/g, '&');

/**
 * `parts` is the work in reading order, ending where the writer is: one body for
 * most formats, or the chapters up to the open one for a long work.
 */
export const recentWriting = (parts: string[], isHtml: boolean, max = MAX_EXCERPT_CHARS) => {
  const text = parts
    .map(part => (isHtml ? htmlToText(part) : part))
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length <= max) return text;

  // Start at a whole word rather than part-way through one.
  const tail = text.slice(-max);
  return tail.slice(tail.search(/\s/) + 1).trim();
};
