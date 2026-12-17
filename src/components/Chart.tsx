import { useState } from 'react'
import { detect, type Candle } from '../lib/strategy'

export function price(value: number) {
  const digits = value >= 1000 ? 2 : value >= 10 ? 3 : 5
  return value.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}
export const time = (stamp: number) =>
  new Date(stamp).toISOString().slice(11, 16)
const green = '#39d9aa',
  red = '#fc737e'
export function Spark({ bars }: { bars: Candle[] }) {
  const values = bars.slice(-32).map((bar) => bar.close)
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1
  return (
    <svg className="spark" viewBox="0 0 78 30" aria-hidden>
      <polyline
        fill="none"
        stroke={values[values.length - 1] >= values[0] ? green : red}
        strokeWidth="1.6"
        points={values
          .map(
            (value, index) =>
              `${(index * 77) / (values.length - 1 || 1)},${27 - (24 * (value - low)) / range}`,
          )
          .join(' ')}
      />
    </svg>
  )
}

export function Chart({
  bars,
  minutes,
  zones,
}: {
  bars: Candle[]
  minutes: number
  zones: boolean
}) {
  const [hover, setHover] = useState<number>()
  const [width, setWidth] = useState(820)
  const data = bars.slice(width < 540 ? -38 : -74)
  const latest = data[data.length - 1]
  if (!latest)
    return (
      <div className="empty chartEmpty">
        No complete candles for this timeframe.
      </div>
    )
  const plot = width - 83,
    gap = plot / (data.length + 2)
  const high = Math.max(...data.map((bar) => bar.high)),
    low = Math.min(...data.map((bar) => bar.low)),
    range = high - low || high * 0.001
  const top = high + range * 0.09,
    bottom = low - range * 0.08
  const vertical = (value: number) =>
    12 + (294 * (top - value)) / (top - bottom)
  const horizontal = (index: number) => gap * (index + 0.6)
  const focus = hover === undefined ? latest : (data[hover] ?? latest)
  const blocks = data
    .map((_, index) => detect(data.slice(0, index + 1), minutes))
    .filter(
      (item) =>
        item &&
        !data.some(
          (bar) =>
            bar.time >= item.confirmed &&
            (item.side === 'Buy'
              ? bar.low <= item.entry
              : bar.high >= item.entry),
        ),
    )
    .slice(-2)
  const maxRange = Math.max(...data.map((bar) => bar.high - bar.low)) || 1
  const color = latest.close >= latest.open ? green : red
  return (
    <div
      className="chart"
      ref={(element) => {
        if (!element) return
        const observer = new ResizeObserver(([entry]) => {
          if (entry.contentRect.width > 100) setWidth(entry.contentRect.width)
        })
        observer.observe(element)
        return () => observer.disconnect()
      }}
    >
      <div className="ohlc">
        {(['open', 'high', 'low', 'close'] as const).map((field) => (
          <span key={field}>
            {field[0].toUpperCase()}{' '}
            <b style={{ color: focus.close >= focus.open ? green : red }}>
              {price(focus[field])}
            </b>
          </span>
        ))}
      </div>
      <svg
        role="img"
        aria-label="Candlestick price chart with candle ranges and order block midpoints"
        preserveAspectRatio="none"
        viewBox={`0 0 ${width} 391`}
        onPointerLeave={() => setHover(undefined)}
        onPointerMove={(event) =>
          setHover(
            Math.min(
              data.length - 1,
              Math.max(
                0,
                Math.floor(
                  (event.clientX -
                    event.currentTarget.getBoundingClientRect().left) /
                    gap,
                ),
              ),
            ),
          )
        }
      >
        {Array.from({ length: 7 }, (_, index) => (
          <g key={index}>
            <line x2={plot} y1={12 + index * 49} y2={12 + index * 49} />
            <text x={plot + 10} y={16 + index * 49}>
              {price(top - (index * (top - bottom)) / 6)}
            </text>
          </g>
        ))}
        {data.map((bar, index) => {
          const center = horizontal(index),
            paint = bar.close >= bar.open ? green : red
          const height = (44 * (bar.high - bar.low)) / maxRange
          return (
            <g key={bar.time}>
              {index % Math.ceil(data.length / (width < 540 ? 4 : 7)) === 0 && (
                <>
                  <line x1={center} x2={center} y1="12" y2="357" />
                  <text x={Math.max(18, center)} y="380" textAnchor="middle">
                    {minutes >= 60
                      ? new Date(bar.time).toISOString().slice(5, 10) + ' '
                      : ''}
                    {time(bar.time)}
                  </text>
                </>
              )}
              <path
                stroke={paint}
                strokeWidth="1.25"
                d={`M${center} ${vertical(bar.high)}V${vertical(bar.low)}`}
              />
              <rect
                fill={paint}
                x={center - gap * 0.33}
                width={gap * 0.66}
                y={vertical(Math.max(bar.open, bar.close))}
                height={Math.max(
                  1.3,
                  Math.abs(vertical(bar.open) - vertical(bar.close)),
                )}
              />
              <rect
                x={center - gap * 0.34}
                width={gap * 0.68}
                height={height}
                y={357 - height}
                fill={paint}
                opacity=".36"
              />
            </g>
          )
        })}
        {zones &&
          blocks.map((block) => {
            if (!block) return null
            const start =
              horizontal(data.findIndex((bar) => bar.time === block.time)) -
              gap * 0.48
            const ink = block.side === 'Buy' ? green : red
            return (
              <g key={block.time}>
                <rect
                  x={start}
                  y={vertical(block.high)}
                  width={plot - start}
                  height={vertical(block.low) - vertical(block.high)}
                  stroke={ink}
                  fill={ink}
                  fillOpacity=".12"
                  strokeOpacity=".6"
                />
                <path
                  stroke={ink}
                  strokeDasharray="5 4"
                  d={`M${start} ${vertical(block.entry)}H${plot}`}
                />
                {plot - start > 110 && (
                  <text
                    x={plot - 8}
                    textAnchor="end"
                    y={vertical(block.high) - 6}
                    style={{ fill: ink }}
                  >
                    {block.side} block
                  </text>
                )}
              </g>
            )
          })}
        <path
          stroke={color}
          strokeDasharray="4 4"
          opacity=".75"
          d={`M0 ${vertical(latest.close)}H${plot}`}
        />
        <rect
          fill={color}
          x={plot}
          y={vertical(latest.close) - 11}
          width="82"
          height="22"
          rx="4"
        />
        <text
          x={plot + 41}
          textAnchor="middle"
          y={vertical(latest.close) + 4}
          style={{ fill: '#081513', fontWeight: 700 }}
        >
          {price(latest.close)}
        </text>
        {hover !== undefined && data[hover] && (
          <g>
            <path
              stroke="#bcc8d5"
              strokeDasharray="3 4"
              d={`M${horizontal(hover)} 12V357 M0 ${vertical(focus.close)}H${plot}`}
            />
            <rect
              x={Math.min(plot - 100, Math.max(0, horizontal(hover) - 50))}
              y="363"
              width="100"
              height="24"
              rx="4"
              fill="#344151"
            />
            <text
              x={Math.min(plot - 50, Math.max(50, horizontal(hover)))}
              y="379"
              textAnchor="middle"
              style={{ fill: 'white' }}
            >
              {new Date(focus.time)
                .toISOString()
                .slice(5, 16)
                .replace('T', ' ')}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
