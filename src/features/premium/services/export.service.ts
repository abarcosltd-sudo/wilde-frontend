import { sanitizeHtml, escapeHtml } from '@/utils';
import { COVER_FILE, wordPackage } from './wordPackage';

/**
 * Client-side export.
 *
 * This used to POST to `/export` on the external API, which returns 404 — that
 * service only exposes `/api/health`. Everything here runs in the browser, so
 * export works without a backend at all.
 *
 * EPUB is deliberately absent: it is a ZIP container with a required manifest,
 * which needs a zip dependency to produce a file that readers will actually
 * open. A broken .epub would be worse than not offering it.
 */
export type ExportFormat = 'pdf' | 'doc' | 'txt';

export const EXPORT_FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'pdf', label: 'PDF (via print)' },
  { value: 'doc', label: 'Word (.doc)' },
  { value: 'txt', label: 'Plain text (.txt, no cover)' },
];

const documentHtml = (title: string, bodyHtml: string, coverTag = '') => `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: Georgia, serif; line-height: 1.6; margin: 2.5cm; color: #111; }
      h1 { font-size: 20pt; margin-bottom: 1.5em; }
      h2, h3, h4 { font-size: 14pt; margin-top: 2em; }
      blockquote { margin-left: 1cm; font-style: italic; color: #555; }
      .cover { text-align: center; margin: 0 0 1.5em; }
      .cover img { max-width: 100%; max-height: 18cm; }
    </style>
  </head>
  <body>
    ${coverTag}
    <h1>${escapeHtml(title)}</h1>
    ${sanitizeHtml(bodyHtml)}
  </body>
</html>`;

const coverBlock = (src: string, size?: { width: number; height: number }) =>
  `<p class="cover" align="center"><img src="${escapeHtml(src)}" alt="Cover"${
    size ? ` width="${size.width}" height="${size.height}"` : ''} /></p>`;

/** Plain formats (poems, scripts) keep their line breaks and indents. */
export const plainToHtml = (text: string) =>
  `<div style="white-space: pre-wrap">${escapeHtml(text).replace(/\r?\n/g, '<br>')}</div>`;

/**
 * The cover as a JPEG, which every version of Word can show, with the size to
 * draw it at: no wider or taller than fits on the page.
 */
const coverForWord = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Cover request failed: ${response.status}`);
  const image = await createImageBitmap(await response.blob());

  const shrink = Math.min(1, 1400 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * shrink);
  canvas.height = Math.round(image.height * shrink);
  const context = canvas.getContext('2d')!;
  // JPEG has no transparency; without this it turns black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const fit = Math.min(1, 420 / canvas.width, 560 / canvas.height);
  return {
    base64: canvas.toDataURL('image/jpeg', 0.9).split(',')[1],
    width: Math.round(canvas.width * fit),
    height: Math.round(canvas.height * fit),
  };
};

const slug = (title: string) =>
  (title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled');

const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked on the next tick so the download has taken hold of the URL first.
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

/** Strips markup to readable text, collapsing block boundaries into newlines. */
const htmlToText = (html: string): string => {
  const el = document.createElement('div');
  el.innerHTML = sanitizeHtml(html);
  el.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
  el.querySelectorAll('p, div, li, h2, h3, h4, blockquote').forEach(block => block.append('\n'));
  return (el.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim();
};

/** Settles once every picture has loaded or failed, or after 15 seconds. */
const imagesSettled = (doc: Document) => Promise.race([
  Promise.all(Array.from(doc.images).map(img => (img.complete
    ? Promise.resolve()
    : new Promise<void>(done => { img.onload = img.onerror = () => done(); })))),
  new Promise(done => setTimeout(done, 15_000)),
]);

/**
 * Renders the document in a hidden iframe and opens the print dialog, where the
 * user can choose "Save as PDF". Uses an iframe rather than `window.open` so it
 * isn't swallowed by a popup blocker.
 *
 * Printing waits for the cover, or the page would be printed with a gap where
 * it should be. Returns whether the cover made it in.
 */
const printAsPdf = async (title: string, bodyHtml: string, coverUrl?: string) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) { frame.remove(); throw new Error('Could not open the print view'); }
  doc.open();
  doc.write(documentHtml(title, bodyHtml, coverUrl ? coverBlock(coverUrl) : ''));
  doc.close();

  await imagesSettled(doc);
  const cover = doc.querySelector<HTMLImageElement>('.cover img');
  const coverAdded = !!cover && cover.naturalWidth > 0;
  if (cover && !coverAdded) cover.parentElement?.remove();

  // The print dialog gives no reliable completion event, so the frame is torn
  // down when it says it has finished, or after a minute.
  win.addEventListener('afterprint', () => frame.remove(), { once: true });
  setTimeout(() => frame.remove(), 60_000);
  win.focus();
  win.print();
  return coverAdded;
};

const wordBlob = async (title: string, bodyHtml: string, coverUrl?: string) => {
  const asWord = (content: string) => new Blob([content], { type: 'application/msword' });
  if (coverUrl) {
    try {
      const cover = await coverForWord(coverUrl);
      const html = documentHtml(title, bodyHtml, coverBlock(COVER_FILE, cover));
      return { blob: asWord(wordPackage(html, cover.base64)), coverAdded: true };
    } catch (err) {
      console.error('Could not add the cover to the Word file:', err);
    }
  }
  return { blob: asWord(documentHtml(title, bodyHtml)), coverAdded: false };
};

/**
 * `coverAdded` is false when there was no cover, the format cannot hold one, or
 * the image could not be loaded. The document is exported either way.
 */
export const exportWork = async (
  title: string, bodyHtml: string, format: ExportFormat, coverUrl?: string,
): Promise<{ coverAdded: boolean }> => {
  const name = slug(title);

  if (format === 'pdf') return { coverAdded: await printAsPdf(title, bodyHtml, coverUrl) };

  if (format === 'doc') {
    const { blob, coverAdded } = await wordBlob(title, bodyHtml, coverUrl);
    download(blob, `${name}.doc`);
    return { coverAdded };
  }

  download(
    new Blob([`${title}\n\n${htmlToText(bodyHtml)}`], { type: 'text/plain;charset=utf-8' }),
    `${name}.txt`,
  );
  return { coverAdded: false };
};
