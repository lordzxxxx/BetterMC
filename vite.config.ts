import { defineConfig } from 'vitest/config'
import { loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { generateSitemapXml } from './src/sitemap'

// Sitemap is derived entirely from code-managed public records. Emit it once
// per build, rather than rebuilding the same XML on every crawler request.
function staticSitemapPlugin(): Plugin {
  return {
    name: 'static-sitemap',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: generateSitemapXml() })
    },
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function devSubmissionsApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: 'dev-submissions-api',
    configureServer(server) {
      server.middlewares.use('/api/submissions', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ message: 'Method not allowed.' }))
          return
        }

        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', async () => {
          try {
            const data = JSON.parse(body)
            const category = escapeHtml(data.category)
            const subject = escapeHtml(data.subject)
            const email = escapeHtml(data.email || 'Not provided')
            const sourceUrl = escapeHtml(data.sourceUrl || 'None listed')
            const details = escapeHtml(data.details)
            const apiKey = env.RESEND_API_KEY || process.env.RESEND_API_KEY
            const contactEmail =
              env.CONTACT_EMAIL || process.env.CONTACT_EMAIL || 'bettermc.org@gmail.com'
            const fromEmail =
              env.RESEND_FROM || process.env.RESEND_FROM || 'BetterMC Desk <onboarding@resend.dev>'

            if (apiKey) {
              const resendRes = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${apiKey}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  from: fromEmail,
                  to: [contactEmail],
                  reply_to: data.email || undefined,
                  subject: `[BetterMC Participate] ${(data.category || '').toUpperCase()}: ${data.subject || 'Correction Submission'}`,
                  text: `BetterMC Community Desk Submission (Dev Server)\n\nCategory: ${data.category}\nSubject: ${data.subject}\nSubmitter Email: ${data.email || 'None'}\nSource URL: ${data.sourceUrl || 'None'}\n\nDetails:\n${data.details}`,
                  html: `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #0f172a; max-width: 600px;">
                    <div style="background-color: #0038a8; color: #ffffff; padding: 16px 20px; border-radius: 6px;">
                      <h2 style="margin: 0; font-size: 18px;">BetterMC Community Desk Submission (Dev Server)</h2>
                    </div>
                    <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 14px;">
                      <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; font-weight: 600; width: 140px; color: #475569;">Category</td><td style="padding: 8px 0;">${category}</td></tr>
                      <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; font-weight: 600; color: #475569;">Subject</td><td style="padding: 8px 0; font-weight: 600;">${subject}</td></tr>
                      <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; font-weight: 600; color: #475569;">Submitter Email</td><td style="padding: 8px 0;">${email}</td></tr>
                      <tr style="border-bottom: 1px solid #f1f5f9;"><td style="padding: 8px 0; font-weight: 600; color: #475569;">Source URL</td><td style="padding: 8px 0;">${sourceUrl}</td></tr>
                    </table>
                    <div style="margin-top: 16px;">
                      <p style="font-weight: 600; color: #475569; margin-bottom: 6px;">Details / Evidence Provided:</p>
                      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; font-size: 14px; white-space: pre-wrap; line-height: 1.5;">${details}</div>
                    </div>
                  </div>`,
                }),
              })

              if (!resendRes.ok) {
                const errText = await resendRes.text()
                console.error('[Vite Dev Server] Resend API error:', errText)
                res.statusCode = 502
                res.setHeader('Content-Type', 'application/json')
                res.end(
                  JSON.stringify({
                    message: 'Resend API returned an error in dev mode: ' + errText,
                  }),
                )
                return
              }
            } else {
              console.log(
                '[Vite Dev Server] Received submission without RESEND_API_KEY (mock mode):',
                data,
              )
            }

            res.statusCode = 201
            res.setHeader('Content-Type', 'application/json')
            res.end(
              JSON.stringify({
                id: 'dev-' + Date.now(),
                message: apiKey
                  ? 'Your submission was sent directly to bettermc.org@gmail.com via Resend.'
                  : 'Your submission was saved for moderator review (Local Dev Mode).',
              }),
            )
          } catch {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ message: 'Invalid JSON request.' }))
          }
        })
      })
    },
  }
}

function devEvaluationsApiPlugin(env: Record<string, string>): Plugin {
  const routes: Record<string, string> = {
    '/api/evaluations/verify': '/api/evaluations/verify.ts',
    '/api/evaluations/reply': '/api/evaluations/reply.ts',
    '/api/evaluations/admin': '/api/evaluations/admin.ts',
    '/api/evaluations': '/api/evaluations/index.ts',
    '/api/projects/checkins': '/api/projects/checkins.ts',
    '/api/issues/upvote': '/api/issues/upvote.ts',
    '/api/issues': '/api/issues/index.ts',
  }

  return {
    name: 'dev-evaluations-api',
    configureServer(server) {
      for (const [key, val] of Object.entries(env)) {
        if (val && !process.env[key]) process.env[key] = val
      }
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0]
        const target = routes[reqPath]
        if (!target) return next()

        const chunks: Buffer[] = []
        req.on('data', (chunk) => chunks.push(Buffer.from(chunk)))
        req.on('end', async () => {
          try {
            const mod = (await server.ssrLoadModule(target)) as {
              default: (request: Request) => Promise<Response>
            }
            const host = req.headers.host || '127.0.0.1:5173'
            const url = `http://${host}${req.url || reqPath}`
            const headers = new Headers()
            for (const [k, v] of Object.entries(req.headers)) {
              if (typeof v === 'string') headers.set(k, v)
              else if (Array.isArray(v)) headers.set(k, v.join(', '))
            }
            const bodyBuf = Buffer.concat(chunks)
            const webReq = new Request(url, {
              method: req.method || 'GET',
              headers,
              body:
                req.method === 'GET' || req.method === 'HEAD' || bodyBuf.length === 0
                  ? undefined
                  : bodyBuf,
            })
            const webRes = await mod.default(webReq)
            res.statusCode = webRes.status
            webRes.headers.forEach((value, key) => res.setHeader(key, value))
            const text = await webRes.text()
            res.end(text)
          } catch (err) {
            console.error('[dev-evaluations-api] Error:', err)
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ message: 'Internal dev server error.' }))
          }
        })
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0]
        if (req.method === 'GET' && reqPath === '/api/projects/checkins') {
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, tallies: {}, myVotes: {}, totalCheckins: 0 }))
          return
        }
        if (req.method === 'GET' && reqPath === '/api/issues') {
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: true,
              issues: [],
              totalApproved: 0,
              countsByBarangay: {},
              myUpvotedIds: [],
            }),
          )
          return
        }
        if (reqPath !== '/api/evaluations' || req.method !== 'GET') return next()
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            ok: true,
            periodKey: '2026-Q4',
            privacyNotice: {
              law: 'Republic Act No. 10173 (Philippines Data Privacy Act of 2012)',
              stored:
                'Salted one-way SHA-256 verification hash, anonymous label (e.g. Resident #a3f9), office rating (1-5), and moderated feedback.',
              notStored:
                'Raw resident names, phone numbers, street addresses, ID numbers, and social links are never stored in public records or shown on the portal.',
            },
            summaries: [],
            leaderboard: { barangay_government: [], sk: [] },
            flaggedOffices: [],
            comments: [],
            replies: [],
          }),
        )
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    server: {
      host: true,
      strictPort: true,
      watch: {
        usePolling: true
      }
    },
    plugins: [react(), staticSitemapPlugin(), devSubmissionsApiPlugin(env), devEvaluationsApiPlugin(env)],
    build: {
      chunkSizeWarningLimit: 1800,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/react') ||
              id.includes('node_modules/react-dom') ||
              id.includes('node_modules/react-router')
            ) {
              return 'react-vendor'
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'icons'
            }
            if (id.includes('node_modules/zod')) {
              return 'validation'
            }
            if (id.includes('node_modules/leaflet')) {
              return 'leaflet-vendor'
            }
            if (id.includes('src/barangayDisclosures')) {
              return 'barangay-disclosures'
            }
            if (id.includes('src/barangayOfficials')) {
              return 'barangay-officials'
            }
            if (id.includes('src/MalaybalayGisMap') || id.includes('src/malaybalayGisData')) {
              return 'malaybalay-gis'
            }
            if (
              id.includes('src/civicMap') ||
              id.includes('src/components/PublicProjectsMapPage') ||
              id.includes('src/components/CivicIssueMapPage') ||
              id.includes('src/components/MalaybalayCivicLeafletMap')
            ) {
              return 'civic-map'
            }
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      globals: true,
      exclude: ['e2e/**', 'node_modules/**'],
    },
  }
})
