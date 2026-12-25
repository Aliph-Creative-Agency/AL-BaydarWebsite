# البيدر

## Run locally

Open PowerShell in the baydar_2 folder and run

~~~powershell
npm run dev
~~~

Open [the site](http://127.0.0.1:4180/) or [staff sign-in](http://127.0.0.1:4180/admin). Press Ctrl+C in that terminal to stop the server.

The desktop copy includes installed dependencies for this Windows machine. To reinstall them, use Node 24 and run npm ci. For a production build, run npm run build followed by npm start.

Run npm run test:accessibility after a build to check every public page. The wording of the privacy, terms and accessibility pages is in src/legal.tsx.

English pages live under /en. Every Arabic text in the code is wrapped in t() and translated in src/english.ts; the build fails if a translation is missing. Workshop text comes from the database and appears as staff wrote it, unless they fill in the optional English boxes. Those need database/english.sql, run once in the Supabase SQL editor.

The faint stone and embroidery backgrounds are drawn by node scripts/patterns.mjs.

Keep .env private. The server reads its Supabase connection from that file. Local forms use the existing live database. Prepared media are in public/media. The optional npm run media command regenerates them from originals using Sharp and FFmpeg.

## Explore the building

Open [Spaces](http://127.0.0.1:4180/#community) and pull down or tap the **مجسّم البيدر** floor plan. Drag to orbit the model and select a room. Choose **ادخل بزاوية 360°** to enter the room, or close the model to return to the previous view. Selecting an object in the panorama opens its description along the edge. The model illustrates the layout with approximate dimensions. The hall, الغرس, الخابية and الحصاد link to actual panoramas with guided camera tours and a speed menu. Double-click, the zoom buttons, or Ctrl with the wheel bring boards and signs closer. The full photographs load only after entering a room. The office has a description only. In the hall, choose **شاشة العرض** to project community photos.

With the local server running and Chrome installed, run `node scripts/tour-check.mjs` to exercise the model and panoramas on desktop and a reduced-motion mobile viewport. Screenshots go in `.qa/`.

## Cloudflare

The live site runs on Cloudflare Workers. `server/worker.ts` serves the pages and passes `/api` to one Durable Object, which runs the same Express API as `npm run dev`. That single object keeps the ordered write queue, and stores staff sessions and rate limits so they survive restarts and deployments. Settings are in `wrangler.jsonc`.

- Build command: `npm run build`. Deploy command: `npx wrangler deploy`. Cloudflare runs both when the production branch is pushed.
- `SUPABASE_SERVICE_ROLE_KEY` must be set as a secret on the Worker. `SUPABASE_URL` is in `wrangler.jsonc`. Branch previews are deliberately not connected to any database.
- `npm run test:cloudflare` and `npm run journeys -- --cloudflare` run the built Worker in Cloudflare's local runtime with a disposable database. Run `npm run build` first.

## Service settings

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are server-only. The service uses the existing workshop, contact, workshop booking and staff tables, staff credential RPCs, capacity trigger, and private workshop-images bucket. It never uses the legacy bookings table.
- `HOST` and `PORT` default to 127.0.0.1 and 4180. Serve the entire Express app on one origin. A static copy of dist alone cannot handle API calls or page metadata. Set `SITE_ORIGIN` to the exact public origin behind a reverse proxy. Use HTTPS and `NODE_ENV=production` in production for Secure cookies.
- Staff sessions expire after eight hours. On the Node server they also end on restart. The server rechecks approval and role for every privileged operation. When self-hosting with Node, the session store, throttles and write queue are process-local, so run one persistent instance. On Cloudflare the Durable Object covers this.
- Existing credentials and approvals remain in Supabase. Signing in loads the staff dashboard, which automatically completes expired workshops using Asia/Jerusalem time. All local forms use the real database unless running the isolated tests.
- Optional `VITE_SENTRY_DSN` enables public React error monitoring at build time. No DSN is bundled by default. No session replay is configured.

## Database consistency

Without changes to the owner database, writes are serialized by one server and the deployed capacity trigger protects against overbooking. Booking and contact updates use separate requests. A network interruption can leave a partial update. Other writers do not participate in the server queue.

For transactional contact and booking writes, review and apply [database/atomic.sql](database/atomic.sql) to the target project, then set `BAYDAR_ATOMIC=1` and restart. Both new RPCs are restricted to service_role. The file is optional and the application never applies it automatically. Retain the existing capacity trigger. Review direct database insert policies separately before public deployment.

## Verification

- `npm test` checks the full-turn tour geometry, Jerusalem schedule cutoffs and both booking implementations against disposable PGlite PostgreSQL databases.
- `npm run journeys` opens headless Chrome against a separate local test server using the production build, synthetic staff credentials and disposable data. It covers pending and approved sign-in, admin permissions, worker removal, password changes, workshop creation, Arabic slug navigation, booking, duplicate rejection, status updates and RTL Excel export. Test credential functions emulate the deployed RPC contract. No live Supabase access is used.
- `npm run preview:check` runs desktop and mobile Chrome against the local server on port 4180. It checks the empty upcoming schedule, audio controls, room markers, wheel scrolling, reduced motion, shared pages and metadata. Change the empty schedule expectation when real upcoming events are added. Screenshots are under the ignored `.qa/` directory.

The office intentionally provides information only. The main hall, training room, student room and kitchen have panoramas. The tour never starts free exploration on scroll alone.

