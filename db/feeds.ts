import { category, step, type Candle, type Feed } from '../src/lib/strategy'

async function read(url: string) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(4500),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error('Unavailable')
  return response.json()
}

async function kraken(symbol: string): Promise<Candle[]> {
  const pair = symbol
    .replace('/', '')
    .replace('BTC', 'XBT')
    .replace('DOGE', 'XDG')
  const { result } = await read(
    `https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=5`,
  )
  const rows = Object.values(result).find(Array.isArray)
  if (!Array.isArray(rows)) return []
  return rows
    .slice(0, -1)
    .map(([time, open, high, low, close]) => ({
      time: time * 1000,
      open: +open,
      high: +high,
      low: +low,
      close: +close,
    }))
}

async function yahoo(symbol: string): Promise<Candle[]> {
  const ticker =
    category(symbol) === 'Crypto'
      ? symbol.replace('/', '-')
      : symbol.includes('/')
        ? symbol.replace('/', '') + '=X'
        : symbol
  const data = await read(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=5m&range=5d`,
  )
  const chart = data.chart.result[0]
  const prices = chart.indicators.quote[0]
  return chart.timestamp.map((seconds: number, index: number) => ({
    time: seconds * 1000,
    open: prices.open[index],
    high: prices.high[index],
    low: prices.low[index],
    close: prices.close[index],
  }))
}

async function dukascopy(symbol: string): Promise<Candle[]> {
  const data = await read(
    `https://freeserv.dukascopy.com/2.0/index.php?path=chart/json3&instrument=${encodeURIComponent(symbol)}&offer_side=BID&interval=5MIN&last_update=0&limit=720`,
  )
  return data.candles.map(([time, open, high, low, close]: number[]) => ({
    time,
    open,
    high,
    low,
    close,
  }))
}

export async function fetchFeed(symbol: string, until: number): Promise<Feed> {
  const providers =
    category(symbol) === 'Crypto'
      ? [kraken, yahoo]
      : symbol.endsWith('=F')
        ? [yahoo]
        : symbol.startsWith('X') || symbol === 'NZD/USD'
          ? [dukascopy, yahoo]
          : [kraken, yahoo]
  let feed: Feed = { bars: [], source: '—', status: 'Unavailable' }
  for (const provider of providers) {
    try {
      const raw = await provider(symbol)
      const bars = raw
        .filter(
          (bar) =>
            Object.values(bar).every(Number.isFinite) &&
            bar.time % step === 0 &&
            bar.time + step <= until &&
            bar.low > 0 &&
            bar.low <= Math.min(bar.open, bar.close) &&
            bar.high >= Math.max(bar.open, bar.close),
        )
        .sort((left, right) => left.time - right.time)
        .slice(-720)
      const latest = bars.at(-1)
      if (!latest || latest.time <= (feed.bars.at(-1)?.time ?? 0)) continue
      feed = {
        source:
          provider === kraken
            ? 'Kraken'
            : provider === yahoo
              ? 'Yahoo Finance'
              : 'Dukascopy',
        bars,
        status: latest.time + step === until ? 'Current' : 'Delayed / closed',
      }
      if (feed.status === 'Current') break
    } catch {
      continue
    }
  }
  return feed
}
