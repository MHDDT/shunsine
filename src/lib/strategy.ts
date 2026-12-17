export const frames = [5, 15, 30, 60, 240]
export const label = (minutes: number) =>
  minutes < 60 ? `${minutes}m` : `${minutes / 60}h`
export const markets = [
  'BTC/USD',
  'ETH/USD',
  'SOL/USD',
  'XRP/USD',
  'ADA/USD',
  'DOGE/USD',
  'LTC/USD',
  'EUR/USD',
  'GBP/USD',
  'USD/JPY',
  'USD/CHF',
  'USD/CAD',
  'AUD/USD',
  'NZD/USD',
  'XAU/USD',
  'XAG/USD',
  'GC=F',
  'SI=F',
]
export const category = (symbol: string) =>
  markets.indexOf(symbol) < 7
    ? 'Crypto'
    : markets.indexOf(symbol) < 14
      ? 'Forex'
      : 'Metals'
export type Candle = {
  time: number
  open: number
  high: number
  low: number
  close: number
}
export type Feed = { bars: Candle[]; source: string; status: string }
export const step = 300000

export function aggregate(bars: Candle[], minutes: number, until: number) {
  const duration = minutes * 60000
  const result: Candle[] = []
  for (let index = 0; index < bars.length; index++) {
    const start = bars[index]
    if (start.time % duration || start.time + duration > until) continue
    const group = bars.slice(index, index + minutes / 5)
    if (
      group.length !== minutes / 5 ||
      group.some((bar, offset) => bar.time !== start.time + offset * step)
    )
      continue
    result.push({
      time: start.time,
      open: start.open,
      high: Math.max(...group.map((bar) => bar.high)),
      low: Math.min(...group.map((bar) => bar.low)),
      close: group[group.length - 1].close,
    })
  }
  return result
}

export function detect(bars: Candle[], minutes: number) {
  const window = bars.slice(-5)
  if (
    window.length !== 5 ||
    window.some(
      (bar, index) => bar.time !== window[0].time + index * minutes * 60000,
    )
  )
    return
  const [first, second, block, away, last] = window
  const direction = Math.sign(first.close - first.open)
  if (
    !direction ||
    [second, away, last].some(
      (bar) => direction * (bar.close - bar.open) <= 0,
    ) ||
    direction * (block.close - block.open) >= 0
  )
    return
  const buy = direction === 1
  const { high, low } = block
  if (
    buy
      ? Math.min(away.low, last.low) < low
      : Math.max(away.high, last.high) > high
  )
    return
  if (
    direction * (second.close - first.close) <= 0 ||
    direction * (last.close - away.close) <= 0 ||
    (buy ? last.close <= high : last.close >= low)
  )
    return
  const entry = (high + low) / 2
  const stop = entry - direction * 0.75 * (high - low)
  return {
    side: buy ? 'Buy' : 'Sell',
    high,
    low,
    entry,
    stop,
    target: entry + 4 * (entry - stop),
    time: block.time,
    confirmed: last.time + minutes * 60000,
    strong: buy
      ? Math.max(away.high, last.high) > Math.max(first.high, second.high)
      : Math.min(away.low, last.low) < Math.min(first.low, second.low),
  }
}
export type Signal = NonNullable<ReturnType<typeof detect>> & {
  symbol: string
  minutes: number
  id: string
  source: string
}
export type Track = {
  active: (Signal & { filled: boolean })[]
  buyGate?: number
  sellGate?: number
  cursor: number
  source: string
}

export function advance(
  state: Track,
  bars: Candle[],
  symbol: string,
  minutes: number,
  until: number,
) {
  const duration = minutes * 60000
  let alert: Signal | undefined
  for (const [index, bar] of bars.entries()) {
    const end = bar.time + duration
    if (end <= state.cursor) continue
    if (state.cursor !== bar.time) state.active = []
    if (state.buyGate !== undefined && bar.high > state.buyGate)
      delete state.buyGate
    if (state.sellGate !== undefined && bar.low < state.sellGate)
      delete state.sellGate
    const prior = bars.slice(Math.max(0, index - 2), index)
    state.active = state.active.filter((trade) => {
      const buy = trade.side === 'Buy'
      if (!trade.filled && (buy ? bar.open < trade.low : bar.open > trade.high))
        return false
      const alreadyFilled = trade.filled
      trade.filled ||= buy ? bar.low <= trade.entry : bar.high >= trade.entry
      if (!trade.filled) return true
      if (buy ? bar.low <= trade.stop : bar.high >= trade.stop) {
        if (buy)
          state.buyGate = Math.max(
            trade.high,
            ...prior.map((item) => item.high),
          )
        else
          state.sellGate = Math.min(trade.low, ...prior.map((item) => item.low))
        return false
      }
      return !(
        alreadyFilled &&
        (buy ? bar.high >= trade.target : bar.low <= trade.target)
      )
    })
    state.cursor = end
    const setup = detect(bars.slice(Math.max(0, index - 4), index + 1), minutes)
    if (!setup) continue
    const buy = setup.side === 'Buy'
    for (const trade of state.active)
      if (trade.filled && trade.side === setup.side)
        trade.stop = buy
          ? Math.max(trade.stop, setup.stop)
          : Math.min(trade.stop, setup.stop)
    if ((buy ? state.buyGate : state.sellGate) !== undefined || until !== end)
      continue
    alert = {
      ...setup,
      symbol,
      minutes,
      source: state.source,
      id: `${symbol}:${minutes}:${setup.time}`,
    }
    state.active.push({ ...alert, filled: false })
  }
  return alert
}
