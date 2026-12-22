/* What the published pages may load. Dev is left open: its server needs more. */
export const csp = import.meta.env.PROD && [
  "default-src 'self'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
  "img-src 'self' data: blob: https://*.goatcounter.com", "font-src 'self'", "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://gc.zgo.at https://challenges.cloudflare.com",
  "worker-src 'self' blob:", 'frame-src https://challenges.cloudflare.com',
  "connect-src 'self' https://*.goatcounter.com https://challenges.cloudflare.com https://portfolio-chatbot.dasouqi.workers.dev",
  'upgrade-insecure-requests',
].join('; ');
