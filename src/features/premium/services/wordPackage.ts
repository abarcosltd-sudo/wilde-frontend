/**
 * Word ignores pictures written into HTML as data URIs. What it does read is
 * MHTML: one file holding the page and its images as separate parts.
 */
export const COVER_FILE = 'cover.jpg';

const BOUNDARY = 'wilde-export-boundary';

const utf8ToBase64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  // One byte at a time: spreading a long work into one call overflows the stack.
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary);
};

/** MIME limits encoded lines to 76 characters. */
const wrap = (base64: string) => base64.replace(/.{76}/g, '$&\r\n');

const part = (name: string, type: string, base64: string) => [
  `--${BOUNDARY}`,
  `Content-Location: file:///C:/wilde/${name}`,
  'Content-Transfer-Encoding: base64',
  `Content-Type: ${type}`,
  '',
  wrap(base64),
  '',
];

/** `html` refers to the picture as `cover.jpg`. */
export const wordPackage = (html: string, coverJpegBase64: string) => [
  'MIME-Version: 1.0',
  `Content-Type: multipart/related; boundary="${BOUNDARY}"`,
  '',
  ...part('document.htm', 'text/html; charset="utf-8"', utf8ToBase64(html)),
  ...part(COVER_FILE, 'image/jpeg', coverJpegBase64),
  `--${BOUNDARY}--`,
  '',
].join('\r\n');
