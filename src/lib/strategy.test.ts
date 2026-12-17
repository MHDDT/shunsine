import { expect, it } from 'vitest'
import { advance, aggregate, detect, step, type Track } from './strategy'

const bars = [
  [10, 13, 9, 12],
  [12, 16, 11, 15],
  [15, 16, 12, 13],
  [13, 16, 12, 15],
  [15, 19, 14, 18],
].map(([open, high, low, close], index) => ({
  time: index * step,
  open,
  high,
  low,
  close,
}))
it('requires both confirmations and mirrors the quarter-height buffer and 4R target', () => {
  expect(detect(bars.slice(0, 4), 5)).toBeUndefined()
  expect(detect(bars, 5)).toMatchObject({
    side: 'Buy',
    entry: 14,
    stop: 11,
    target: 26,
    strong: true,
  })
  const inverted = bars.map((bar) => ({
    ...bar,
    open: 40 - bar.open,
    close: 40 - bar.close,
    high: 40 - bar.low,
    low: 40 - bar.high,
  }))
  expect(detect(inverted, 5)).toMatchObject({
    side: 'Sell',
    entry: 26,
    stop: 29,
    target: 14,
    strong: true,
  })
})
it('rejects a wick through the block and a missing candle', () => {
  expect(
    detect(
      bars.map((bar, index) => (index === 3 ? { ...bar, low: 11 } : bar)),
      5,
    ),
  ).toBeUndefined()
  expect(
    detect(
      bars.map((bar, index) =>
        index === 4 ? { ...bar, time: step * 5 } : bar,
      ),
      5,
    ),
  ).toBeUndefined()
})
it('uses only complete UTC intervals', () => {
  expect(aggregate(bars, 15, 3 * step)).toEqual([
    { time: 0, open: 10, high: 16, low: 9, close: 13 },
  ])
  expect(aggregate(bars, 15, 3 * step - 1)).toEqual([])
  expect(aggregate(bars.slice(1), 15, 6 * step)).toEqual([])
})
it('records one signal, stops out once, and waits for a new high', () => {
  const track: Track = { active: [], cursor: 0, source: 'fixture' }
  expect(advance(track, bars, 'EUR/USD', 5, step * 5)).toBeDefined()
  expect(advance(track, bars, 'EUR/USD', 5, step * 5)).toBeUndefined()
  const stopped = [
    ...bars,
    { time: 5 * step, open: 18, high: 18, low: 10, close: 11 },
  ]
  advance(track, stopped, 'EUR/USD', 5, step * 6)
  expect(track.active).toHaveLength(0)
  expect(track.buyGate).toBe(19)
  advance(
    track,
    [...stopped, { time: 6 * step, open: 11, high: 20, low: 10, close: 19 }],
    'EUR/USD',
    5,
    step * 7,
  )
  expect(track.buyGate).toBeUndefined()
})
