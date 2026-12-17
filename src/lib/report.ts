import { createServerFn } from '@tanstack/react-start'

export const getReport = createServerFn({ method: 'GET' }).handler(async () => {
  const { db } = await import('../../db/index')
  const { snapshots, alerts } = await import('../../db/schema')
  const { desc } = await import('drizzle-orm')
  const [rows, history] = await Promise.all([
    db.select().from(snapshots),
    db.select().from(alerts).orderBy(desc(alerts.created)).limit(100),
  ])
  return {
    rows,
    history,
    configured: Boolean(
      process.env.ALERT_REPOSITORY &&
      process.env.ALERT_DISPATCH_TOKEN &&
      process.env.ALERT_EVENT_TYPE,
    ),
  }
})
export type Report = Awaited<ReturnType<typeof getReport>>
