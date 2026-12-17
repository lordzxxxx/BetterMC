import { feedbackSchema } from '../src/feedback.js'
import { SlidingWindowRateLimiter } from '../src/evaluation/rateLimiter.js'

export const config = {
  runtime: 'edge',
}

const MAX_BODY_BYTES = 16_384
const TURNSTILE_TIMEOUT_MS = 5_000
const RESEND_TIMEOUT_MS = 10_000
const DEFAULT_CONTACT_EMAIL = 'bettermc.org@gmail.com'
const DEFAULT_RESEND_FROM = 'BetterMC Desk <onboarding@resend.dev>'
// Strict 2 submissions per 15 minutes per device and per IP to protect the 100/day Resend mailer quota
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1_000
const RATE_LIMIT_MAX_REQUESTS = 2
const DAILY_EMAIL_SAFETY_CAP = 80
const DEVICE_COOKIE_NAME = 'bmc_device_id'
const DEVICE_ID_REGEX = /^[a-f0-9-]{16,64}$/i
const ABUSIVE_BOT_UA_REGEX =
  /\b(sqlmap|nikto|masscan|nmap|scrapy|zgrab|dirbuster|gobuster|wpscan|acunetix|hydra|nuclei|burpsuite|ffuf|feroxbuster|wfuzz|commix|whatweb|nessus|openvas|metasploit)\b/i

const ipLimiter = new SlidingWindowRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_REQUESTS)
const deviceLimiter = new SlidingWindowRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_REQUESTS)
const fingerprintLimiter = new SlidingWindowRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_REQUESTS)
const dailyMailerLimiter = new SlidingWindowRateLimiter(24 * 60 * 60 * 1_000, DAILY_EMAIL_SAFETY_CAP)

export function resetSubmissionRateLimits(): void {
  ipLimiter.clear()
  deviceLimiter.clear()
  fingerprintLimiter.clear()
  dailyMailerLimiter.clear()
}

function json(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return Response.json(body, {
    status,
    headers: {
      'cache-control': 'no-store',
      'content-type': 'application/json; charset=utf-8',
      'cross-origin-resource-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    },
  })
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean> {
  const body = new FormData()
  body.set('secret', secret)
  body.set('response', token)
  body.set('remoteip', ip)
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    })
    if (!response.ok) return false
    const result = (await response.json()) as { success?: boolean }
    return result.success === true
  } catch {
    return false
  }
}

class RequestBodyTooLargeError extends Error {}

async function readJsonBody(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new RequestBodyTooLargeError()
  }

  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let totalBytes = 0
  let body = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    totalBytes += value.byteLength
    if (totalBytes > MAX_BODY_BYTES) {
      await reader.cancel()
      throw new RequestBodyTooLargeError()
    }
    body += decoder.decode(value, { stream: true })
  }
  body += decoder.decode()
  return JSON.parse(body)
}

function isAllowedOrigin(request: Request): boolean {
  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite === 'cross-site') return false
  const origin = request.headers.get('origin')
  if (!origin) return true
  try {
    const originUrl = new URL(origin)
    const requestUrl = new URL(request.url)
    if (originUrl.origin === requestUrl.origin) return true
    const host = originUrl.hostname.toLowerCase()
    if (
      host === 'bettermalaybalay.cloud' ||
      host.endsWith('.bettermalaybalay.cloud') ||
      host === 'bettermc.ph' ||
      host.endsWith('.bettermc.ph') ||
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      /^(bettermc|bettermalaybalay|better-mc)(-[a-z0-9-]+)?\.vercel\.app$/.test(host)
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

function readDeviceCookie(request: Request): { deviceId: string; setCookieHeader?: string } {
  const cookieHeader = request.headers.get('cookie') ?? ''
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (k === DEVICE_COOKIE_NAME && DEVICE_ID_REGEX.test(v)) {
      return { deviceId: v }
    }
  }
  const freshId = crypto.randomUUID()
  const isHttps = request.url.startsWith('https://')
  const attrs = [
    `${DEVICE_COOKIE_NAME}=${freshId}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=2592000',
    ...(isHttps ? ['Secure'] : []),
  ]
  return { deviceId: freshId, setCookieHeader: attrs.join('; ') }
}

function checkRateLimit(request: Request): {
  allowed: boolean
  retryAfterSec: number
  setCookieHeader?: string
} {
  const ip =
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    'unknown'
  const ua = (request.headers.get('user-agent') ?? '').slice(0, 160)
  const lang = (request.headers.get('accept-language') ?? '').slice(0, 64)
  const { deviceId, setCookieHeader } = readDeviceCookie(request)
  const fpKey = `${ip}|${ua}|${lang}`

  const devRes = deviceLimiter.check(deviceId)
  if (!devRes.allowed) return { allowed: false, retryAfterSec: devRes.retryAfterSec, setCookieHeader }

  const fpRes = fingerprintLimiter.check(fpKey)
  if (!fpRes.allowed) return { allowed: false, retryAfterSec: fpRes.retryAfterSec, setCookieHeader }

  const ipRes = ipLimiter.check(ip)
  if (!ipRes.allowed) return { allowed: false, retryAfterSec: ipRes.retryAfterSec, setCookieHeader }

  return { allowed: true, retryAfterSec: 0, setCookieHeader }
}

interface ResendPayload {
  apiKey: string
  from: string
  to: string
  replyTo?: string
  submission: {
    category: string
    subject: string
    details: string
    sourceUrl?: string
    email?: string
  }
}

async function sendResendEmail({
  apiKey,
  from,
  to,
  replyTo,
  submission,
}: ResendPayload): Promise<{ ok: boolean; status: number; error?: string }> {
  const categoryLabel = escapeHtml(submission.category.toUpperCase())
  const subjectLabel = escapeHtml(submission.subject)
  const detailsHtml = escapeHtml(submission.details).replace(/\n/g, '<br/>')
  const emailVal = submission.email ? escapeHtml(submission.email) : 'Not provided'
  const sourceVal = submission.sourceUrl
    ? `<a href="${escapeHtml(submission.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(submission.sourceUrl)}</a>`
    : 'None listed'

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>BetterMC Civic Submission</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; margin: 0; padding: 24px;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden;">
    <div style="background-color: #0038a8; color: #ffffff; padding: 20px 24px;">
      <h1 style="margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.02em;">BetterMC Community Desk</h1>
      <p style="margin: 4px 0 0; font-size: 13px; color: #dbeafe;">New civic participation submission for review</p>
    </div>
    <div style="padding: 24px;">
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 0; font-weight: 600; width: 140px; color: #475569;">Request Type</td>
          <td style="padding: 10px 0; color: #0f172a;"><span style="display: inline-block; padding: 3px 8px; background: #eff6ff; color: #0038a8; border-radius: 4px; font-weight: 600; font-size: 12px;">${categoryLabel}</span></td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 0; font-weight: 600; color: #475569;">Subject</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600;">${subjectLabel}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 0; font-weight: 600; color: #475569;">Submitter Email</td>
          <td style="padding: 10px 0; color: #0f172a;">${emailVal}</td>
        </tr>
        <tr style="border-bottom: 1px solid #f1f5f9;">
          <td style="padding: 10px 0; font-weight: 600; color: #475569;">Supporting Source</td>
          <td style="padding: 10px 0; color: #0f172a;">${sourceVal}</td>
        </tr>
      </table>
      <div style="margin-top: 16px;">
        <div style="font-weight: 600; font-size: 13px; color: #475569; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.05em;">Details / Evidence Provided</div>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 14px; font-size: 14px; line-height: 1.6; color: #1e293b;">
          ${detailsHtml}
        </div>
      </div>
      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
        Delivered via BetterMC public portal (<a href="https://bettermalaybalay.cloud/participate" style="color: #0038a8;">bettermalaybalay.cloud/participate</a>).
      </div>
    </div>
  </div>
</body>
</html>`

  const text = `BetterMC Community Desk Submission
========================================
Request Type: ${submission.category.toUpperCase()}
Subject: ${submission.subject}
Submitter Email: ${submission.email || 'Not provided'}
Supporting Source: ${submission.sourceUrl || 'None listed'}

Details:
${submission.details}

----------------------------------------
Delivered via https://bettermalaybalay.cloud/participate`

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: replyTo,
        subject: `[BetterMC Participate] ${submission.category.toUpperCase()}: ${submission.subject}`,
        html,
        text,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    })

    if (!res.ok) {
      const errText = await res.text()
      return { ok: false, status: res.status, error: errText }
    }
    return { ok: true, status: res.status }
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : 'Resend request failed',
    }
  }
}

export async function handleSubmission(request: Request): Promise<Response> {
  try {
    if (!isAllowedOrigin(request)) {
      return json({ message: 'Cross-site submissions are not accepted.' }, 403)
    }
    if (ABUSIVE_BOT_UA_REGEX.test(request.headers.get('user-agent') ?? '')) {
      return json({ message: 'Automated scanner requests are not accepted.' }, 403)
    }
    if (!request.headers.get('content-type')?.includes('application/json')) {
      return json({ message: 'Expected a JSON request.' }, 415)
    }

    const rateCheck = checkRateLimit(request)
    const cookieHeader = rateCheck.setCookieHeader
      ? { 'set-cookie': rateCheck.setCookieHeader }
      : undefined
    if (!rateCheck.allowed) {
      const mins = Math.max(1, Math.ceil(rateCheck.retryAfterSec / 60))
      return json(
        {
          message: `Submission limit reached: maximum 2 submissions per 15 minutes per device. Please try again in ${mins} ${mins === 1 ? 'minute' : 'minutes'}.`,
          retryAfterSec: rateCheck.retryAfterSec,
        },
        429,
        { ...cookieHeader, 'retry-after': String(rateCheck.retryAfterSec) },
      )
    }

    const apiKey = process.env.RESEND_API_KEY
    const contactEmail = process.env.CONTACT_EMAIL || DEFAULT_CONTACT_EMAIL
    const resendFrom = process.env.RESEND_FROM || DEFAULT_RESEND_FROM
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY

    if (!apiKey) {
      return json(
        {
          message: `The submission desk is currently undergoing setup. Please email your inquiry directly to ${contactEmail}.`,
        },
        503,
        cookieHeader,
      )
    }

    let input: unknown
    try {
      input = await readJsonBody(request)
    } catch (error) {
      if (error instanceof RequestBodyTooLargeError) {
        return json({ message: 'The request is too large.' }, 413, cookieHeader)
      }
      return json({ message: 'The request body is not valid JSON.' }, 400, cookieHeader)
    }

    const parsed = feedbackSchema.safeParse(input)
    if (!parsed.success) {
      return json(
        {
          message: 'Review the form fields and try again.',
          issues: parsed.error.flatten().fieldErrors,
        },
        400,
        cookieHeader,
      )
    }

    // Silent honeypot protection against bots without consuming Resend quota
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return json({ message: 'Submission rejected.' }, 400, cookieHeader)
    }

    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
      request.headers.get('x-real-ip') ??
      'unknown'

    if (turnstileSecret) {
      if (
        !parsed.data.turnstileToken ||
        !(await verifyTurnstile(turnstileSecret, parsed.data.turnstileToken, ip))
      ) {
        return json({ message: 'Human verification failed. Please retry.' }, 400, cookieHeader)
      }
    }

    // Protect the 100/day Resend free-tier mailer quota from sudden bot floods
    const dailyCheck = dailyMailerLimiter.check('global-daily-submissions')
    if (!dailyCheck.allowed) {
      return json(
        {
          message: `The daily automated email limit has been reached to protect the desk. Please email ${contactEmail} directly.`,
        },
        503,
        { ...cookieHeader, 'retry-after': String(dailyCheck.retryAfterSec) },
      )
    }

    const id = crypto.randomUUID()
    const emailResult = await sendResendEmail({
      apiKey,
      from: resendFrom,
      to: contactEmail,
      replyTo: parsed.data.email || undefined,
      submission: parsed.data,
    })

    if (!emailResult.ok) {
      console.error('Resend delivery failed:', emailResult.error)
      return json(
        {
          message: `The submission could not be delivered to the desk. Please email ${contactEmail} directly.`,
        },
        502,
        cookieHeader,
      )
    }

    return json(
      {
        id,
        message: 'Your submission was sent to the BetterMC desk for review.',
      },
      201,
      cookieHeader,
    )
  } catch (error) {
    console.error('Submission processing error:', error instanceof Error ? error.message : 'Unknown error')
    return json(
      {
        message: 'An error occurred while processing your submission. Please try again.',
      },
      500,
    )
  }
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ message: 'Method not allowed.' }, 405)
  }
  return handleSubmission(request)
}

export async function POST(request: Request): Promise<Response> {
  return handleSubmission(request)
}
