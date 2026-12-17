import { pgTable, text, jsonb, bigint } from 'drizzle-orm/pg-core'
import type { Feed, Signal, Track } from '../src/lib/strategy'

export const snapshots = pgTable('snapshots', {
  symbol: text().primaryKey(),
  checked: bigint({ mode: 'number' }).notNull(),
  feed: jsonb().$type<Feed>().notNull(),
  tracks: jsonb().$type<Record<string, Track>>().notNull(),
})
export const alerts = pgTable('alerts', {
  id: text().primaryKey(),
  created: bigint({ mode: 'number' }).notNull(),
  signal: jsonb().$type<Signal>().notNull(),
  delivery: text().notNull(),
})
