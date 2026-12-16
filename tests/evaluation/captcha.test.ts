import { describe, expect, it } from "vitest";
import {
  CAPTCHA_DIGITS,
  CAPTCHA_LENGTH,
  CAPTCHA_LETTERS,
  createCaptchaChallenge,
  generateCaptchaCode,
} from "../../src/evaluation/captcha";

describe("alphanumeric SVG CAPTCHA generator", () => {
  it("generates unambiguous 6-character codes with 3 letters and 3 numbers", () => {
    for (let i = 0; i < 40; i++) {
      const code = generateCaptchaCode();
      expect(code).toHaveLength(CAPTCHA_LENGTH);
      expect(code).not.toMatch(/[0O1IL5SQZ]/);

      const letters = [...code].filter((c) => CAPTCHA_LETTERS.includes(c));
      const digits = [...code].filter((c) => CAPTCHA_DIGITS.includes(c));
      expect(letters).toHaveLength(3);
      expect(digits).toHaveLength(3);
    }
  });

  it("renders pure vector <path> SVG without scrapeable <text> elements", () => {
    const { code, svg, imageDataUri } = createCaptchaChallenge();
    expect(svg).toContain("<svg");
    expect(svg).toContain("<path");
    expect(svg.toLowerCase()).not.toContain("<text");
    expect(svg).not.toContain(code);
    expect(imageDataUri.startsWith("data:image/svg+xml;base64,")).toBe(true);

    const decoded = atob(imageDataUri.replace("data:image/svg+xml;base64,", ""));
    expect(decoded).toContain("<svg");
    expect(decoded.toLowerCase()).not.toContain("<text");
  });
});
