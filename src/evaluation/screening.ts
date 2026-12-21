import type { ScreeningFlag } from "./types";

/**
 * Computes a salted, one-way SHA-256 hex digest using Web Crypto (works in Node, Edge, and browsers).
 */
export async function hashIdentifier(rawValue: string, salt: string): Promise<string> {
  const normalized = rawValue.trim().toLowerCase();
  const data = new TextEncoder().encode(`${salt}:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Formats a citywide sequential, zero-padded anonymous label (e.g. "Resident #0001").
 */
export function formatSequentialResidentLabel(sequenceNumber: number): string {
  const safeNumber = Math.max(1, Math.floor(Number.isFinite(sequenceNumber) ? sequenceNumber : 1));
  return `Resident #${String(safeNumber).padStart(4, "0")}`;
}

/**
 * Legacy helper: derives a deterministic, non-reversible 4-hex label from a hash.
 */
export function formatAnonymousLabel(residentHash: string): string {
  const suffix = residentHash.slice(0, 4) || "0000";
  return `Resident #${suffix}`;
}

/**
 * Strips invisible/zero-width Unicode bypass characters, control characters,
 * and normalizes whitespace before screening, storage, or display.
 */
export function sanitizeCommentText(input: string): string {
  const withoutInvisible = input.replace(
    /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g,
    "",
  );
  let cleaned = "";
  for (let i = 0; i < withoutInvisible.length; i++) {
    const code = withoutInvisible.charCodeAt(i);
    cleaned += code <= 31 || code === 127 ? " " : withoutInvisible[i];
  }
  return cleaned.replace(/\s+/g, " ").trim();
}

const PHONE_PATTERNS = [
  /\b(?:\+?63|0)9\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/i,
  /\b(?:\(0\d{2}\)|0\d{2})[\s.-]?\d{3}[\s.-]?\d{4}\b/i,
  /\b\d{3}[\s.-]\d{4}\b/,
  /(?:\+?63|0)\s*9(?:\s*\d){9}\b/,
];

const XSS_OR_INJECTION_PATTERNS = [
  /<\s*\/?\s*[a-z][^>]*>/i,
  /<\s*\/?\s*(?:script|iframe|object|embed|svg|img|a|style|link|meta|form|input|base|math)\b/i,
  /\b(?:javascript|vbscript|data)\s*:/i,
  /\bon[a-z]{3,20}\s*=/i,
  /\bexpression\s*\(/i,
  /\{\{[\s\S]*?\}\}|\$\{[\s\S]*?\}/,
];

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

const SOCIAL_LINK_PATTERNS = [
  /https?:\/\/\S+/i,
  /\b(?:www\.)?(?:facebook\.com|fb\.com|fb\.me|messenger\.com|m\.me|tiktok\.com|instagram\.com|x\.com|twitter\.com|t\.me|youtube\.com|youtu\.be)\b/i,
  /(?:^|\s)@[a-z0-9._]{3,}\b/i,
];

const PRIVATE_HOME_ADDRESS_PATTERNS = [
  /\b(?:lot\s+\d+\s+block\s+\d+|blk\.?\s*\d+\s+lot\s+\d+|house\s*(?:no\.?|#)\s*\d+)\b/i,
  /\b\d{1,4}\s+[a-z]+\s+(?:street|st\.|avenue|ave\.|road|rd\.|drive|dr\.)\b/i,
];

const ADDRESS_PATTERNS = [
  /\b(?:purok|prk\.?|sitio|zone|blk\.?|block)\s+\d+[a-z]?(?:\s*,|\s+brgy|\s+barangay|\s+malaybalay)?/i,
  ...PRIVATE_HOME_ADDRESS_PATTERNS,
];

// Honorifics & accusing-person patterns in English, Tagalog, and Bisaya
const NAME_ACCUSATION_PATTERNS = [
  /\b(?:kap|kapitan|punong\s+barangay|kagawad|kgwd|sk\s+chair(?:person|man)?|hon\.?|mr\.?|mrs\.?|ms\.?|sir|ma['’]?am|miss)\s+[A-Z][a-z]{2,}(?:\s+[A-Z]\.?)?(?:\s+[A-Z][a-z]{2,})?/g,
  /\b(?:si|ni|kay|kang)\s+[A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})+\b/g,
  /\b(?:blame|accuse|kasalanan\s+ni|sala\s+ni|gibuhat\s+ni|siya\s+si)\s+[A-Z][a-z]{2,}/gi,
];

// Multilingual profanity (English, Tagalog, Bisaya/Cebuano)
const PROFANITY_TERMS = [
  // English
  "fuck",
  "fucking",
  "shit",
  "bullshit",
  "bitch",
  "asshole",
  "bastard",
  "idiot",
  "moron",
  "stupid",
  // Tagalog
  "putangina",
  "putang ina",
  "puta",
  "gago",
  "gaga",
  "tarantado",
  "ulol",
  "bobo",
  "boba",
  "tanga",
  "inutil",
  "kupal",
  "lintik",
  "hayop",
  "buwisit",
  "bwisit",
  "pakyu",
  "punyeta",
  // Bisaya / Cebuano
  "yawa",
  "giatay",
  "atay",
  "piste",
  "pisti",
  "animal",
  "buang",
  "boang",
  "bogo",
  "bugo",
  "libog",
  "bilat",
  "oten",
  "utin",
  "iyot",
  "kayat",
  "pakyaw",
  "way pulos",
  "walay pulos",
];

// Threats & violence (English, Tagalog, Bisaya)
const THREAT_TERMS = [
  "kill you",
  "will kill",
  "shoot",
  "bomb",
  "burn down",
  "beat you up",
  "patayin",
  "papatayin",
  "bugbugin",
  "sunugin",
  "patyon",
  "pusilon",
  "bantay ka",
  "kulatahon",
  "patay ka",
  "ipatumba",
  "banta",
];

// Trolling / harassment / spam / Philippine phishing indicators
const SPAM_PATTERNS = [
  /(.)\1{5,}/i, // e.g., aaaaaaa or !!!!!!!
  /\b(?:buy now|free money|crypto|casino|betting|loan now|click here|pm me|dm me|gcash\s+free|free\s+gcash|scatter|online\s+sabong|e-?sabong|color\s+game|jili|pogo|earn\s+from\s+home|work\s+from\s+home\s+daily|bit\.ly|tinyurl\.com|tinyurl|t\.co|wa\.me)\b/i,
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeForDuplicateCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type ScreenCommentOptions = {
  comment: string;
  knownOfficialNames?: readonly string[];
  recentApprovedOrPendingComments?: readonly string[];
  /** When true (e.g. Civic Issue Map), allows public Purok/Sitio/Zone landmarks while still blocking private house/lot addresses. */
  allowPublicLocationLandmarks?: boolean;
};

export type ScreeningResult = {
  blocked: boolean;
  needsReview: boolean;
  flags: ScreeningFlag[];
  normalizedComment: string;
};

/**
 * Screens a resident comment against privacy, no-name-dropping, profanity,
 * threat, spam, and duplicate rules across English, Tagalog, and Bisaya.
 */
export function screenEvaluationComment(options: ScreenCommentOptions): ScreeningResult {
  const normalizedComment = sanitizeCommentText(options.comment);
  const lower = normalizedComment.toLowerCase();
  const flags: ScreeningFlag[] = [];

  // 0. HTML / XSS script injection check -> block
  if (XSS_OR_INJECTION_PATTERNS.some((pattern) => pattern.test(normalizedComment))) {
    flags.push({
      category: "spam",
      severity: "block",
      message: "HTML tags, scripts, and unsafe URIs are not permitted.",
    });
  }

  // 1. Contact details (phone numbers & emails) -> block
  if (PHONE_PATTERNS.some((pattern) => pattern.test(normalizedComment)) || EMAIL_PATTERN.test(normalizedComment)) {
    flags.push({
      category: "contact_detail",
      severity: "block",
      message: "Comments cannot include phone numbers or email addresses.",
    });
  }

  // 2. Social media links or handles -> block
  if (SOCIAL_LINK_PATTERNS.some((pattern) => pattern.test(normalizedComment))) {
    flags.push({
      category: "social_link",
      severity: "block",
      message: "Comments cannot include website URLs, social media links, or @handles.",
    });
  }

  // 3. Specific home/purok addresses -> block
  const activeAddressPatterns = options.allowPublicLocationLandmarks
    ? PRIVATE_HOME_ADDRESS_PATTERNS
    : ADDRESS_PATTERNS;
  if (activeAddressPatterns.some((pattern) => pattern.test(normalizedComment))) {
    flags.push({
      category: "address",
      severity: "block",
      message: options.allowPublicLocationLandmarks
        ? "Do not include private house or lot numbers — describe public landmarks instead."
        : "Do not include specific house, lot, street, or purok addresses.",
    });
  }

  // 4. Personal names / naming or accusing individuals -> block
  let mentionsOfficialName = false;
  if (options.knownOfficialNames?.length) {
    for (const fullName of options.knownOfficialNames) {
      const tokens = fullName
        .toLowerCase()
        .replace(/[^a-z\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 4);
      // Match full name or two+ distinct name tokens (e.g. first + last name)
      const matchedTokens = tokens.filter((token) =>
        new RegExp(`\\b${escapeRegExp(token)}\\b`, "i").test(normalizedComment),
      );
      if (matchedTokens.length >= 2) {
        mentionsOfficialName = true;
        break;
      }
    }
  }

  const hasNamePattern = NAME_ACCUSATION_PATTERNS.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(normalizedComment);
  });

  if (mentionsOfficialName || hasNamePattern) {
    flags.push({
      category: "personal_name",
      severity: "block",
      message:
        "Feedback must target the office (e.g., SK Chairperson or Barangay Captain office), not name or accuse specific individuals.",
    });
  }

  // 5. Threats -> block
  if (
    THREAT_TERMS.some((term) =>
      new RegExp(`\\b${escapeRegExp(term)}\\b`, "i").test(lower),
    )
  ) {
    flags.push({
      category: "threat",
      severity: "block",
      message: "Comments containing threats or violence are not permitted.",
    });
  }

  // 6. Profanity (EN / Tagalog / Bisaya) -> block
  if (
    PROFANITY_TERMS.some((term) =>
      new RegExp(`\\b${escapeRegExp(term)}\\b`, "i").test(lower),
    )
  ) {
    flags.push({
      category: "profanity",
      severity: "block",
      message: "Please use respectful, constructive language without profanity or insults.",
    });
  }

  // 7. Spam & trolling -> block or flag for review
  if (SPAM_PATTERNS.some((pattern) => pattern.test(normalizedComment))) {
    flags.push({
      category: "spam",
      severity: "block",
      message: "Comment looks like spam or promotional content.",
    });
  }

  const lettersOnly = normalizedComment.replace(/[^a-zA-Z]/g, "");
  if (lettersOnly.length >= 12) {
    const uppercaseCount = lettersOnly.replace(/[^A-Z]/g, "").length;
    if (uppercaseCount / lettersOnly.length > 0.75) {
      flags.push({
        category: "trolling",
        severity: "review",
        message: "Excessive ALL CAPS detected; flagged for moderator review.",
      });
    }
  }

  // 8. Duplicate comment check
  if (options.recentApprovedOrPendingComments?.length) {
    const normalizedTarget = normalizeForDuplicateCheck(normalizedComment);
    const isDuplicate = options.recentApprovedOrPendingComments.some(
      (existing) => normalizeForDuplicateCheck(existing) === normalizedTarget,
    );
    if (isDuplicate) {
      flags.push({
        category: "duplicate",
        severity: "block",
        message: "A duplicate comment was already submitted recently.",
      });
    }
  }

  const blocked = flags.some((flag) => flag.severity === "block");
  const needsReview = flags.some((flag) => flag.severity === "review");

  return {
    blocked,
    needsReview,
    flags,
    normalizedComment,
  };
}
