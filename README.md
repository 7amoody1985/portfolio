# dasouqi.com

Mohammed Dasouqi's portfolio: a scroll-driven 3D scene where one cloud of particles turns into each project, a car dashboard you can operate, and a CV printed from the same content.

**Live:** [dasouqi.com](https://dasouqi.com)

Built with [Astro](https://astro.build) and [Three.js](https://threejs.org). The AI assistant is Claude behind a Cloudflare Worker.

## Where things are

```
.
├─ next/                       # the site
│  ├─ src/content.js           # every word, date and link, for the site and the CV
│  ├─ src/pages/index.astro    # the page
│  ├─ src/pages/404.astro
│  ├─ src/pages/print/         # the CV as a printable page (dev server only)
│  ├─ src/scene/               # the 3D: shapes, particle cloud, dashboard, quality control
│  ├─ src/styles/              # theme colours (tokens.css) and layout
│  ├─ src/csp.js               # what the published pages may load
│  ├─ scripts/print-cv.mjs     # prints the CV to PDF
│  └─ public/                  # files served as they are: CV, reports, demos, pictures
├─ chatbot-worker/             # the assistant's Cloudflare Worker
├─ .github/workflows/deploy.yml
└─ index.html, 404.html, assets/, cv/   # the first version of the site, kept for going back
```

## Work on it

```bash
cd next
npm install
npm run dev       # http://localhost:4321
npm run build     # the published files, in next/dist
npm run cv        # prints the CV again; needs the dev server and Firefox
```

Edit `src/content.js`, run `npm run cv` if the CV changed, and update `chatbot-worker/src/knowledge.js` to match.

Add `?motion=off` to the address to see the version for people who turn off motion, or `?tier=0` to `?tier=3` to force a quality level.

### Performance

The scene draws only when something changes and stops when it is covered. It measures its own frame times and lowers the detail when they slip. Where 3D can't run, the page shows a still picture. Measure while scrolling, on a weak graphics card too.

## Publish

Pushing a change in `next/` to `main` builds the site and publishes it (`.github/workflows/deploy.yml`). Other branches are never published.

This needs **Settings → Pages → Source: GitHub Actions**. To go back to the first version of the site, set the source to **Deploy from a branch**, `main`, `/ (root)`.

## The assistant

The chat widget calls a small Cloudflare Worker that passes questions to the Claude API, so the key never reaches the browser. It answers from `chatbot-worker/src/knowledge.js`, and from a digest of a project's report (`reports.js`) when a visitor asks about that project.

```bash
cd chatbot-worker
npm install
npx wrangler deploy --config wrangler.toml
```

Always pass `--config`, or wrangler takes the whole repo for static files. The API key is a Worker secret: `npx wrangler secret put ANTHROPIC_API_KEY --config wrangler.toml`. If the Worker's address changes, update it in `index.astro` and `csp.js`.

### Abuse & cost protection

The worker layers several defences so the chat can't be scraped or used to run up the Anthropic bill:
- **Origin allowlist + CORS** — only the site's own origins may call `/chat`.
- **Per-IP burst limit** — 10 requests / 60 s via the `RATE_LIMITER` binding.
- **Daily cost caps** — a hard backstop in the `USAGE` KV namespace: 800 accepted messages/day globally and 40/day per IP (UTC, tunable at the top of `src/index.js`). Fails open on KV errors so a hiccup never takes the chat down.
- **Cloudflare Turnstile** — an invisible bot challenge. It's enforced only when the `TURNSTILE_SECRET` worker secret is set, so the worker stays working before it's configured. One successful check earns a signed 30-minute pass (`X-Chat-Verification` header, kept in `sessionStorage`), so visitors see at most one checkbox per chat session, not one per message.

To turn Turnstile on:
1. In the Cloudflare dashboard, **Turnstile → Add widget** (mode: Managed) for your domain ex:`dasouqi.com`. Note the **site key** (public) and **secret key** (private).
2. Set `turnstileSiteKey` in `next/src/pages/index.astro` to the site key.
3. Set the secret on the worker: `npx wrangler secret put TURNSTILE_SECRET --config wrangler.toml` (paste the secret key).
4. **Go-live order matters:** deploy the front-end (site key live) *before* setting the worker secret, or set the secret only once the new `chatbot.js` is live — otherwise the live page sends no token and every request is rejected. Turnstile is skipped automatically on localhost.

## License

Free to use and adapt for your own portfolio.
