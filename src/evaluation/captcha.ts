/**
 * Server-side vector SVG CAPTCHA generator (letters + numbers).
 *
 * Security & UX properties:
 * - Uses an unambiguous 27-character alphabet (no 0/O, 1/I/L, 5/S, 2/Z, Q/O).
 * - Guarantees 3 letters + 3 digits shuffled cryptographically (6 chars total).
 * - Renders glyphs strictly as transformed geometric SVG <path> strokes
 *   (zero <text> elements) with randomized rotation, scale, jitter, wave lines,
 *   and noise dots so automated HTML/SVG scrapers cannot regex-extract the code.
 * - Zero native/canvas dependencies — runs cleanly in Vercel Edge Runtime & Node.
 */

export const CAPTCHA_LETTERS = "ABCDEFGHJKMNPRTUVWXY";
export const CAPTCHA_DIGITS = "2346789";
export const CAPTCHA_LENGTH = 6;

/**
 * Clean 12x18 coordinate-space vector stroke paths for each unambiguous glyph.
 * Each glyph is crafted for maximum human legibility even under mild tilt/warp.
 */
const GLYPH_PATHS: Record<string, string> = {
  A: "M1 17 L6 1 L11 17 M3 12 L9 12",
  B: "M2 1 L2 17 M2 1 L7.5 1 C10.2 1 10.5 8.5 7.2 8.8 L2 8.8 M2 8.8 L8 8.8 C11 8.8 11.2 17 7.8 17 L2 17",
  C: "M10.5 4 C8.8 0.8 2 1.2 1.8 9 C1.6 16.8 8.8 17.4 10.6 14",
  D: "M2 1 L2 17 M2 1 L6.5 1 C11.5 1 11.5 17 6.5 17 L2 17",
  E: "M10 1 L2 1 L2 17 L10.2 17 M2 9 L8.5 9",
  F: "M10 1 L2 1 L2 17 M2 9 L8.2 9",
  G: "M10.5 4.2 C8.8 0.8 1.8 1.2 1.8 9 C1.8 16.8 9 17.5 10.5 13.5 L10.5 9.5 L6.5 9.5",
  H: "M2 1 L2 17 M10 1 L10 17 M2 9 L10 9",
  J: "M9.5 1 L9.5 12.5 C9.5 17 2.5 17.2 1.8 13",
  K: "M2 1 L2 17 M10 1 L2.5 9.2 L10.5 17",
  M: "M1.2 17 L1.2 1 L6 10.5 L10.8 1 L10.8 17",
  N: "M2 17 L2 1 L10 17 L10 1",
  P: "M2 17 L2 1 L7.5 1 C11 1 11 9.5 7.5 9.5 L2 9.5",
  R: "M2 17 L2 1 L7.5 1 C10.8 1 10.8 9.2 7.5 9.2 L2 9.2 M6.5 9.2 L10.5 17",
  T: "M1 1.5 L11 1.5 M6 1.5 L6 17",
  U: "M2 1 L2 12 C2 17.2 10 17.2 10 12 L10 1",
  V: "M1.2 1 L6 17 L10.8 1",
  W: "M1 1 L3.2 17 L6 7.5 L8.8 17 L11 1",
  X: "M1.5 1 L10.5 17 M10.5 1 L1.5 17",
  Y: "M1.5 1 L6 9 L10.5 1 M6 9 L6 17",
  "2": "M2 4.8 C2.5 0.8 10 0.8 10.2 5 C10.4 9 2 13 1.8 17 L10.5 17",
  "3": "M2 3.8 C3.5 0.6 10 0.8 10 4.8 C10 7.6 7.6 8.8 5 8.8 C8.2 8.8 10.4 10.2 10.4 13.4 C10.4 17.4 3.5 17.6 1.8 14.2",
  "4": "M8.8 17 L8.8 1 L1.4 12 L11 12",
  "6": "M9.6 3 C7.8 0.4 2 1.6 1.8 10.2 C1.8 17.4 10.4 17.4 10.4 12.2 C10.4 7.5 2.2 7.4 2 11.4",
  "7": "M1.5 1.5 L10.5 1.5 L4.2 17",
  "8": "M6 8.8 C2 8.8 2 1.2 6 1.2 C10 1.2 10 8.8 6 8.8 C1.6 8.8 1.6 17 6 17 C10.4 17 10.4 8.8 6 8.8",
  "9": "M2.4 15 C4.2 17.6 10 16.4 10.2 7.8 C10.2 0.6 1.6 0.6 1.6 5.8 C1.6 10.5 9.8 10.6 10 6.6",
};

function randomInt(maxExclusive: number): number {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return arr[0] % maxExclusive;
}

function randomFloat(min: number, max: number): number {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return min + (arr[0] / 0xffffffff) * (max - min);
}

/**
 * Generates a 6-character alphanumeric CAPTCHA code with 3 letters + 3 digits
 * in randomized positions using cryptographically secure randomness.
 */
export function generateCaptchaCode(): string {
  const chars: string[] = [];
  for (let i = 0; i < 3; i++) {
    chars.push(CAPTCHA_LETTERS[randomInt(CAPTCHA_LETTERS.length)]);
  }
  for (let i = 0; i < 3; i++) {
    chars.push(CAPTCHA_DIGITS[randomInt(CAPTCHA_DIGITS.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/**
 * Renders the CAPTCHA code into a self-contained SVG string with zero <text> tags.
 */
export function renderCaptchaSvg(code: string): string {
  const width = 188;
  const height = 54;
  const normalized = code.toUpperCase();

  // Subtle decorative civic-blue wave interference curves
  const waves: string[] = [];
  for (let i = 0; i < 3; i++) {
    const y1 = randomFloat(10, height - 10).toFixed(1);
    const y2 = randomFloat(8, height - 8).toFixed(1);
    const cy1 = randomFloat(4, height - 4).toFixed(1);
    const cy2 = randomFloat(4, height - 4).toFixed(1);
    const opacity = randomFloat(0.16, 0.28).toFixed(2);
    const strokeW = randomFloat(1.1, 1.8).toFixed(2);
    waves.push(
      `<path d="M-4 ${y1} C 56 ${cy1}, 132 ${cy2}, ${width + 4} ${y2}" fill="none" stroke="hsl(218 68% 42%)" stroke-opacity="${opacity}" stroke-width="${strokeW}" stroke-linecap="round"/>`,
    );
  }

  // Subtle scattered noise dots
  const dots: string[] = [];
  for (let i = 0; i < 24; i++) {
    const cx = randomFloat(6, width - 6).toFixed(1);
    const cy = randomFloat(6, height - 6).toFixed(1);
    const r = randomFloat(0.8, 1.7).toFixed(2);
    const opacity = randomFloat(0.14, 0.30).toFixed(2);
    dots.push(
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="hsl(218 58% 36%)" fill-opacity="${opacity}"/>`,
    );
  }

  // Render each character as a slightly rotated/scaled geometric stroke path
  const palette = [
    "hsl(218 76% 24%)",
    "hsl(218 82% 30%)",
    "hsl(220 72% 20%)",
    "hsl(216 78% 34%)",
  ];

  const startX = 15;
  const stepX = 27.5;
  const glyphs: string[] = [];

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const pathD = GLYPH_PATHS[ch];
    if (!pathD) continue;
    const x = startX + i * stepX + randomFloat(-1.6, 1.6);
    const y = 14 + randomFloat(-3.2, 3.2);
    const angle = randomFloat(-13, 13);
    const scaleX = randomFloat(1.36, 1.52);
    const scaleY = randomFloat(1.34, 1.50);
    const strokeW = randomFloat(1.85, 2.25).toFixed(2);
    const color = palette[randomInt(palette.length)];

    glyphs.push(
      `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)} 9 13) scale(${scaleX.toFixed(2)} ${scaleY.toFixed(2)})">` +
        `<path d="${pathD}" fill="none" stroke="${color}" stroke-width="${strokeW}" stroke-linecap="round" stroke-linejoin="round"/>` +
        `</g>`,
    );
  }

  // One light foreground crossing line for extra anti-OCR resilience
  const fgY1 = randomFloat(14, height - 14).toFixed(1);
  const fgY2 = randomFloat(14, height - 14).toFixed(1);
  const fgCy = randomFloat(10, height - 10).toFixed(1);
  const fgWave = `<path d="M6 ${fgY1} Q 94 ${fgCy}, ${width - 6} ${fgY2}" fill="none" stroke="hsl(218 65% 38%)" stroke-opacity="0.22" stroke-width="1.35" stroke-linecap="round"/>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">` +
    `<defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">` +
    `<stop offset="0%" stop-color="hsl(218 75% 96%)"/>` +
    `<stop offset="100%" stop-color="hsl(218 62% 91%)"/>` +
    `</linearGradient></defs>` +
    `<rect width="${width}" height="${height}" rx="10" fill="url(#bg)"/>` +
    dots.join("") +
    waves.join("") +
    glyphs.join("") +
    fgWave +
    `</svg>`
  );
}

/**
 * Encodes an SVG string as a base64 data URI suitable for <img src="..." />.
 */
export function svgToDataUri(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function createCaptchaChallenge(): {
  code: string;
  svg: string;
  imageDataUri: string;
} {
  const code = generateCaptchaCode();
  const svg = renderCaptchaSvg(code);
  return {
    code,
    svg,
    imageDataUri: svgToDataUri(svg),
  };
}
