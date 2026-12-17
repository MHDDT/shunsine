import { markets, type Candle } from './strategy'

const bases = [
  67432.8, 3521.42, 147.83, 0.5247, 0.4127, 0.1361, 82.31, 1.08427, 1.27365,
  156.427, 0.89432, 1.36832, 0.66821, 0.61127, 2347.82, 29.524, 2361.2, 29.712,
]
const path = [
  12, 16, 21, 18, 23, 26, 24, 18, 20, 15, 10, 13, 9, 6, 12, 16, 15, 23, 29, 26,
  31, 36, 39, 34, 38, 33, 27, 23, 26, 21, 19, 22, 17, 23, 28, 26, 32, 37, 43,
  40, 46, 52, 48, 43, 46, 39, 36, 33, 38, 42, 39, 47, 53, 58, 55, 61, 67, 63,
  59, 56, 58, 52, 47, 50, 55, 53, 59, 64, 60, 68, 76, 80, 74, 78, 83, 79, 75,
  71, 74, 69, 65, 72, 76, 73, 79, 85, 88, 84, 92, 95, 91, 97, 102, 99, 94, 89,
  91, 83, 79, 85, 81, 88, 94, 99, 96, 102, 108, 104, 111, 116, 112, 108, 113,
  118, 115, 121, 126, 123, 117, 122, 128, 134, 131, 137,
]
export function example(symbol: string, minutes: number): Candle[] {
  const index = markets.indexOf(symbol)
  const base = bases[index]
  const scale = base * (index < 7 ? 0.00024 : 0.000048)
  const pattern = path
    .slice(-78)
    .map((value, position) =>
      index === 0
        ? value + Math.sin(position * 0.18) * 19
        : value * (index % 3 === 1 ? -1 : 1) * 0.5 +
          Math.sin(position * 0.29 + index) * 13 +
          Math.cos(position * index) * 5,
    )
  if (index === 0)
    pattern.splice(
      -21,
      21,
      80,
      87,
      92,
      83,
      96,
      103,
      110,
      106,
      111,
      116,
      119,
      113,
      108,
      114,
      111,
      121,
      127,
      123,
      129,
      136,
      133,
    )
  const price = (value: number) =>
    base + (value - pattern[pattern.length - 1]) * scale
  return pattern.map((value, position) => {
    const open = price(pattern[position - 1] ?? value - 4)
    const close = price(value)
    const tail =
      index === 0 && position === 60
        ? 6
        : 1 + Math.abs(Math.cos(position * 7)) * 4
    return {
      time:
        Date.UTC(2026, 0, 15, 16) -
        (pattern.length - position) * minutes * 60000,
      open,
      close,
      high:
        Math.max(open, close) +
        scale * (1 + Math.abs(Math.sin(position * 4)) * 4),
      low: Math.min(open, close) - scale * tail,
    }
  })
}
