Before any change, read AGENTS.md and follow its rules. Never edit src/lib/totals.ts figures. Keep npm test passing.

This is a fictional-data demo only, as requested by the user. Sign-in is simulated,
not verified email ownership. Do not use it to store real insurance documents or
personal information. Each browser receives a signed, HttpOnly demo session;
PostgreSQL claim owner keys are namespaced by that random session so different
visitors using Ruben's email cannot access one another's demo claim.
Claims and uploads are a clearly labelled fictional demo, not private customer
storage. Keep the exact upload/dashboard notice: "Demo version: please don't upload real documents yet."
Keep the waitlist table: it stores only what people submit in the form, and the
app must not expose waitlist records for reading.

Run with `npm run dev` (Vite on port 5000, Express on 8787).
Production uses `npm run build` then `npm start`.
PostgreSQL uses Replit's `DATABASE_URL`; the session needs `SESSION_SECRET`.
Uploaded files stay in the browser's IndexedDB; PDFs are downloaded locally.
The user dropped App Storage because bucket creation failed on their account.
Do not add App Storage or bucket-dependent file endpoints for this demo.
The development schema is documented in `server/schema.sql`; Replit Publish
applies the development schema to production. Do not run schema DDL at startup.

Document reading is sample-only and uses SHA-256 over the original sample bytes.
Unknown files require manual entry. Do not restore AI setup guidance or request
personal API keys for this demo.

"Send claim" uses the Replit Gmail connector only. The user approved demo sends
only to the connected Gmail inbox, never arbitrary recipients or adjusters.
Keep the recipient visible before confirmation, enforce send limits and duplicate
protection on the server, and mark a claim sent only after Gmail accepts it.
Claim PDFs are generated in the browser and sent directly; do not add bucket storage.
Insurer tracking, follow-ups and reminders remain simulated.
