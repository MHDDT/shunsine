# BlockScope architecture

TanStack Start mounts the scanner from `src/routes/index.tsx`. Dashboard and SVG views live in `src/components`, with styles in `src/styles.css`. `src/lib/report.ts` is the read-only server function. Do not expose credentials or dispatch from the browser. `src/lib/example.ts` is exclusively for labeled UI examples.

`netlify/functions/scan.mts` runs on the UTC five-minute schedule. `db/feeds.ts` normalizes provider candles. `src/lib/strategy.ts` contains the pure pattern detector, interval aggregation, and per-market simulation transitions. Keep timestamps in UTC milliseconds, never infer missing bars, and preserve deterministic alert IDs. Use the existing Vitest fixtures for rule changes. Keep Drizzle schema and generated migrations in sync under `db` and `netlify/database/migrations`. Use pnpm, strict TypeScript, named exports, and repository Prettier conventions.
