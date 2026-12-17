import { and, eq, gte, lt, or, sql } from 'drizzle-orm'
import { db } from '../../db/index'
import { snapshots, alerts } from '../../db/schema'
import { fetchFeed } from '../../db/feeds'
import {
  advance,
  aggregate,
  frames,
  label,
  markets,
  step,
  type Signal,
} from '../../src/lib/strategy'

export const config = { schedule: '*/5 * * * *' }

async function dispatch(signal: Signal) {
  const repo = process.env.ALERT_REPOSITORY
  const token = process.env.ALERT_DISPATCH_TOKEN
  const event = process.env.ALERT_EVENT_TYPE
  if (!repo || !token || !event || !/^[\w.-]+\/[\w.-]+$/.test(repo))
    return 'Saved only'
  const price = (value: number) => Number(value.toPrecision(9))
  const message = `${signal.side} ${signal.symbol} • ${label(signal.minutes)} • ${signal.source}\nBlock ${price(signal.low)}–${price(signal.high)} • ${signal.strong ? 'Structure break' : 'Standard'}\nLimit ${price(signal.entry)} • Stop ${price(signal.stop)} • 4R target ${price(signal.target)}\nClosed ${new Date(signal.confirmed).toISOString()}`
  try {
    const response = await fetch(
      `https://api.github.com/repos/${repo}/dispatches`,
      {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'BlockScope',
        },
        body: JSON.stringify({
          event_type: event,
          client_payload: { message, signal, id: signal.id },
        }),
      },
    )
    return response.status === 204
      ? 'Accepted'
      : response.status >= 500 || response.status === 429
        ? 'Retry'
        : `Rejected (${response.status})`
  } catch {
    return 'Unconfirmed'
  }
}

export default async function scan() {
  const until = Math.floor(Date.now() / step) * step
  const previous = await db
    .select({ symbol: snapshots.symbol, tracks: snapshots.tracks })
    .from(snapshots)
  const results = await Promise.all(
    markets.map(async (symbol, index) => {
      await new Promise((resolve) => setTimeout(resolve, 1000 + index * 450))
      const feed = await fetchFeed(symbol, until)
      const tracks = previous.find((row) => row.symbol === symbol)?.tracks ?? {}
      const found: Signal[] = []
      if (feed.status === 'Current')
        for (const minutes of frames) {
          if (until % (minutes * 60000)) continue
          const bars = aggregate(feed.bars, minutes, until)
          if (bars.at(-1)?.time !== until - minutes * 60000) continue
          const track = (tracks[minutes] ??= {
            active: [],
            cursor: until - minutes * 60000,
            source: feed.source,
          })
          if (track.source !== feed.source) {
            track.active = []
            track.source = feed.source
          }
          const signal = advance(track, bars, symbol, minutes, until)
          if (signal) found.push(signal)
        }
      return { row: { symbol, checked: until, feed, tracks }, found }
    }),
  )
  const pending = results.flatMap((result) =>
    result.found.map((signal) => ({
      id: signal.id,
      signal,
      created: until,
      delivery: 'Pending',
    })),
  )
  if (pending.length)
    await db.insert(alerts).values(pending).onConflictDoNothing()
  await db
    .insert(snapshots)
    .values(results.map((result) => result.row))
    .onConflictDoUpdate({
      target: snapshots.symbol,
      set: {
        feed: sql`excluded.feed`,
        checked: sql`excluded.checked`,
        tracks: sql`excluded.tracks`,
      },
      setWhere: lt(snapshots.checked, until),
    })
  const queue = await db
    .update(alerts)
    .set({ delivery: 'Sending' })
    .where(
      and(
        gte(alerts.created, until - step),
        or(eq(alerts.delivery, 'Pending'), eq(alerts.delivery, 'Retry')),
      ),
    )
    .returning()
  await Promise.all(
    queue.map(async (row) => {
      const status = await dispatch(row.signal)
      await db
        .update(alerts)
        .set({
          delivery:
            status === 'Retry' && row.created < until ? 'Failed' : status,
        })
        .where(eq(alerts.id, row.id))
    }),
  )
}
