import express from 'express'
import helmet from 'helmet'
import { check } from '../domain/accounts.js'
import { digest } from '../utils/auth.js'
import { razorReady, testMode } from '../services/payments.js'

export function configureHTTP(app, cfg) {
  const origin = new URL(cfg.APP_URL || 'http://localhost:5000')
  const secure = origin.protocol === 'https:'
  if (
    !secure &&
    (cfg.NODE_ENV === 'production' ||
      (razorReady(cfg) && !testMode(cfg)) ||
      !['127.0.0.1', 'localhost'].includes(origin.hostname))
  )
    throw Error('APP_URL needs HTTPS outside localhost.')
  if (cfg.TRUST_PROXY_HOPS) {
    const hops = Number(cfg.TRUST_PROXY_HOPS)
    if (!Number.isInteger(hops) || hops < 0 || hops > 5) throw Error('Invalid proxy count.')
    app.set('trust proxy', hops)
  }
  const cookie = secure ? '__Host-sjm' : 'sjm'
  const options = { httpOnly: true, sameSite: 'strict', secure, path: '/' }
  app.disable('x-powered-by')
  app.set('query parser', 'simple')
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
          objectSrc: ["'none'"],
          baseUri: ["'none'"],
          frameAncestors: ["'none'"],
          frameSrc: ['https://*.razorpay.com'],
          connectSrc: ["'self'", 'https://*.razorpay.com', 'https://*.razorpay.in'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://*.razorpay.com'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          upgradeInsecureRequests: secure ? [] : null,
        },
      },
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      strictTransportSecurity: secure ? undefined : false,
      referrerPolicy: { policy: 'no-referrer' },
    })
  )
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })

  return { cookie, options, origin, secure }
}

export function attachSession(app, db, cfg, { cookie, origin, secure }) {
  const users = db.collection('users'),
    sessions = db.collection('sessions')
  app.use('/api', express.json({ limit: '16kb' }), async (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      const localDev =
        cfg.NODE_ENV === 'development' && !secure && ['http://127.0.0.1:5173', 'http://localhost:5173'].includes(req.get('origin'))
      check(
        (localDev || req.get('origin') === origin.origin || (cfg.NODE_ENV === 'development' && !secure && ['localhost', '127.0.0.1'].includes(origin.hostname) && ['http://localhost:'+ (origin.port || '80'), 'http://127.0.0.1:'+ (origin.port || '80')].includes(req.get('origin')))) &&
          req.get('x-sjm') === '1' &&
          req.is('application/json'),
        'Request origin or type not accepted.',
        403
      )
      check(req.body && typeof req.body === 'object' && !Array.isArray(req.body))
    }
    const token = (req.get('Cookie') || '')
      .split(/;\s*/)
      .find((x) => x.startsWith(cookie + '='))
      ?.slice(cookie.length + 1)
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      req.sessionId = digest(token)
      const s = await sessions.findOne({ _id: req.sessionId, expireAt: { $gt: new Date() } })
      if (s) req.user = await users.findOne({ _id: s.name, active: true, version: s.version })
    }
    next()
  })
}

export function requireAdmin(req, _res, next) {
  check(req.user, 'Please sign in.', 401)
  check(req.user.role === 'admin', 'Administrator access required.', 403)
  next()
}
