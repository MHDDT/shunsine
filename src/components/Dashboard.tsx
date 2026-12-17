import { useEffect, useState, useRef, useCallback } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  ChevronRight,
  Clock3,
  Layers,
  Maximize,
  Minimize,
  RefreshCw,
  ScanLine,
  Search,
  Settings2,
  X,
  Radio,
  ChartCandlestick,
  Boxes,
} from 'lucide-react'
import { getReport, type Report } from '../lib/report'
import {
  category,
  markets,
  frames,
  label,
  aggregate,
  step,
  detect,
  type Signal,
} from '../lib/strategy'
import { example } from '../lib/example'
import { Chart, Spark, price, time } from './Chart'
import { Title } from './Title'

const names = [
  'Bitcoin',
  'Ethereum',
  'Solana',
  'XRP',
  'Cardano',
  'Dogecoin',
  'Litecoin',
  'Euro',
  'British Pound',
  'Japanese Yen',
  'Swiss Franc',
  'Canadian Dollar',
  'Australian Dollar',
  'New Zealand Dollar',
  'Gold Spot',
  'Silver Spot',
  'Gold Futures',
  'Silver Futures',
]
const countries = ['eu', 'gb', 'jp', 'ch', 'ca', 'au', 'nz']
const tabs = ['Scanner', 'Alerts', 'Strategy']
const icons = [ScanLine, Bell, BookOpen]
function Icon({ symbol }: { symbol: string }) {
  const index = markets.indexOf(symbol)
  if (index >= 14)
    return (
      <span className={'metal ' + (index % 2 ? 'silver' : '')}>
        <Boxes size={18} />
      </span>
    )
  return (
    <img
      className="asset"
      alt=""
      src={`/icons/${index < 7 ? symbol.slice(0, -4).toLowerCase() : countries[index - 7]}.svg`}
    />
  )
}
function change(bars: ReturnType<typeof example>) {
  if (!bars.length) return null
  const percent = 100 * (bars[bars.length - 1].close / bars[0].open - 1)
  return (
    <span className={percent >= 0 ? 'positive' : 'negative'}>
      {percent >= 0 ? '+' : ''}
      {percent.toFixed(2)}%
    </span>
  )
}
function examples() {
  const history: Report['history'] = []
  markets.forEach((symbol, index) => {
    const minutes = frames[index % 5],
      bars = example(symbol, minutes)
    for (let count = bars.length; count >= 5; count--) {
      const match = detect(bars.slice(0, count), minutes)
      if (!match) continue
      const id = 'example' + symbol
      history.push({
        id,
        created: match.confirmed,
        delivery: 'Example',
        signal: { ...match, minutes, id, symbol, source: 'Example' },
      })
      break
    }
  })
  return history.sort((left, right) => right.created - left.created)
}
const sampleHistory = examples()
export function Dashboard() {
  const [page, setPage] = useState('Scanner'),
    [symbol, setSymbol] = useState(markets[0]),
    [minutes, setMinutes] = useState(5)
  const [filter, setFilter] = useState('All'),
    [search, setSearch] = useState(''),
    [searching, setSearching] = useState(false)
  const [report, setReport] = useState<Report>(),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(false),
    [now, setNow] = useState(0)
  const [zones, setZones] = useState(true),
    [wide, setWide] = useState(false),
    [demo, setDemo] = useState(false)
  const [selected, setSelected] = useState<Signal>(),
    dialog = useRef<HTMLDialogElement>(null)
  const refresh = useCallback(async () => {
    setBusy(true)
    try {
      setReport(await getReport())
      setError(false)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }, [])
  useEffect(() => {
    void refresh()
    setNow(Date.now())
    const clock = setInterval(() => setNow(Date.now()), 1000),
      poll = setInterval(() => void refresh(), 60000)
    return () => {
      clearInterval(clock)
      clearInterval(poll)
    }
  }, [refresh])
  const sample = demo || !report?.rows.length
  const rows = markets.map((market, index) => {
    const row = report?.rows.find((item) => item.symbol === market)
    const bars = sample
      ? example(market, minutes)
      : aggregate(row?.feed.bars ?? [], minutes, row?.checked ?? 0)
    return { market, name: names[index], bars, row }
  })
  const current = rows[markets.indexOf(symbol)]
  const latest = current.bars.at(-1)
  const history = sample ? sampleHistory : (report?.history ?? [])
  const visible = rows.filter(
    (item) =>
      (filter === 'All' || category(item.market) === filter) &&
      (item.market + ' ' + item.name)
        .toLowerCase()
        .replace('/', '')
        .includes(search.toLowerCase().replace('/', '')),
  )
  const checked = report?.rows[0]?.checked ?? 0
  const stale = !!checked && now - checked > step * 2
  const remaining = Math.ceil((step - (now % step)) / 1000)
  const navigate = (tab: string) => {
    setPage(tab)
    setWide(false)
    window.scrollTo(0, 0)
  }
  const open = (signal?: Signal) => {
    setSelected(signal)
    dialog.current?.showModal()
  }
  return (
    <>
      <header>
        <div className="wrap header">
          <div className="brand">
            <img src="/favicon.svg" alt="" />
            BlockScope
          </div>
          <nav>
            {tabs.map((tab, index) => {
              const TabIcon = icons[index]
              return (
                <button
                  key={tab}
                  className={page === tab ? 'active' : ''}
                  onClick={() => navigate(tab)}
                >
                  <TabIcon />
                  {tab}
                </button>
              )
            })}
          </nav>
          <div className="right">
            <span className="clock">
              <Clock3 />
              {now ? new Date(now).toISOString().slice(11, 19) : '--:--:--'} UTC
            </span>
            <button
              className="square"
              aria-label="Scanner settings"
              onClick={() => open()}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <div>
            {page === 'Scanner' ? (
              <Title />
            ) : (
              <h1>{page === 'Alerts' ? 'Alert history' : 'Strategy guide'}</h1>
            )}
            <div className="summary">
              18 markets <i /> 5 timeframes <i /> Every 5 minutes
            </div>
          </div>
          <div className="actions">
            {sample ? (
              <span className="tag demo">Example data</span>
            ) : (
              <span className={'tag ' + (stale || error ? 'demo' : '')}>
                <em />
                {stale || error
                  ? 'Check scanner'
                  : `${report?.rows.filter((row) => row.feed.status === 'Current').length}/18 current`}
              </span>
            )}
            <span className="timer">
              Next scan{' '}
              <b>
                {now
                  ? `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`
                  : '--:--'}
              </b>
            </span>
            <button
              className="square"
              aria-label="Refresh scanner results"
              title="Refresh scanner results"
              onClick={() => void refresh()}
              disabled={busy}
            >
              <RefreshCw className={busy ? 'spin' : ''} />
            </button>
          </div>
        </div>
        {error && (
          <p className="notice">
            Scanner data could not be refreshed.{' '}
            {sample ? 'Showing examples.' : 'Showing the last saved scan.'}
          </p>
        )}
        {demo && !!checked && (
          <button className="notice" onClick={() => setDemo(false)}>
            Viewing examples · Return to scan results
          </button>
        )}
        {page === 'Scanner' && (
          <div className={'layout ' + (wide ? 'wide' : '')}>
            <section className="panel instrument">
              <div className="instrumentTitle">
                <Icon symbol={symbol} />
                <div>
                  <h2>{symbol}</h2>
                  <small>
                    {current.name}
                    {category(symbol) === 'Crypto' ? ' / US Dollar' : ''}
                  </small>
                </div>
                <div className="quote">
                  {latest ? price(latest.close) : '—'}
                  {change(current.bars.slice(-74))}
                </div>
                <button
                  className="plain expand"
                  aria-label={wide ? 'Restore watchlist' : 'Expand chart'}
                  onClick={() => setWide(!wide)}
                >
                  {wide ? <Minimize /> : <Maximize />}
                </button>
              </div>
              <div className="tools">
                <div className="frames">
                  {frames.map((frame) => (
                    <button
                      key={frame}
                      className={minutes === frame ? 'chosen' : ''}
                      onClick={() => setMinutes(frame)}
                    >
                      {label(frame)}
                    </button>
                  ))}
                </div>
                <button
                  className={'blockToggle ' + (zones ? 'on' : '')}
                  aria-pressed={zones}
                  onClick={() => setZones(!zones)}
                >
                  <Layers />
                  Order blocks
                  <span />
                </button>
              </div>
              <Chart
                key={symbol + minutes}
                bars={current.bars}
                minutes={minutes}
                zones={zones}
              />
              <div className="legend">
                <span>
                  <span className="key green" />
                  Buy block
                </span>
                <span>
                  <span className="key red" />
                  Sell block
                </span>
                <span>
                  <span className="dash" />
                  Midpoint
                </span>
                <small>
                  {sample
                    ? 'Example'
                    : `${current.row?.feed.source} · ${stale ? 'Stale' : current.row?.feed.status}`}{' '}
                  · UTC
                </small>
              </div>
            </section>
            {!wide && (
              <section className="panel watch">
                <div className="sectionHead">
                  <h2>Watchlist</h2>
                  <span className="count">{visible.length}</span>
                  <button
                    className="plain"
                    aria-label="Search markets"
                    onClick={() => {
                      setSearching(!searching)
                      setSearch('')
                    }}
                  >
                    {searching ? <X /> : <Search />}
                  </button>
                </div>
                {searching ? (
                  <input
                    autoFocus
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search markets"
                  />
                ) : (
                  <div className="filters">
                    {['All', 'Crypto', 'Forex', 'Metals'].map((item) => (
                      <button
                        key={item}
                        className={filter === item ? 'chosen' : ''}
                        onClick={() => setFilter(item)}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
                <div className="list">
                  {visible.map(({ market, name, bars }) => (
                    <button
                      key={market}
                      className={
                        'market ' + (market === symbol ? 'selected' : '')
                      }
                      onClick={() => setSymbol(market)}
                    >
                      <Icon symbol={market} />
                      <span>
                        <strong>{market}</strong>
                        <small>{name}</small>
                      </span>
                      <Spark bars={bars} />
                      <span className="value">
                        {bars.length ? price(bars[bars.length - 1].close) : '—'}
                        {bars.length ? (
                          change(bars.slice(-74))
                        ) : (
                          <small>Unavailable</small>
                        )}
                      </span>
                    </button>
                  ))}
                  {!visible.length && (
                    <div className="empty">No matching markets.</div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}
        {page !== 'Strategy' ? (
          <section className="panel signals">
            <div className="sectionHead">
              <Radio className="mint" />
              <h2>{page === 'Scanner' ? 'Recent signals' : 'Signals'}</h2>
              {sample && <small>Example</small>}
              {page === 'Scanner' && (
                <button
                  className="plain more"
                  onClick={() => navigate('Alerts')}
                >
                  View all <ChevronRight />
                </button>
              )}
            </div>
            {report && !report.configured && !sample && (
              <p className="deliveryNotice">
                GitHub delivery is off. Signals are saved here only.
              </p>
            )}
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Market',
                      'Direction',
                      'Timeframe',
                      'Entry',
                      'Stop loss',
                      'Target (4R)',
                      'Time (UTC)',
                      'Dispatch',
                    ].map((title) => (
                      <th key={title}>{title}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history
                    .slice(0, page === 'Scanner' ? 5 : 100)
                    .map(({ signal, delivery, id }) => (
                      <tr key={id} onClick={() => open(signal)}>
                        <td>
                          <button className="plain">
                            <Icon symbol={signal.symbol} />
                            {signal.symbol}
                          </button>
                        </td>
                        <td>
                          <span
                            className={
                              'badge ' +
                              (signal.side === 'Buy' ? 'positive' : 'negative')
                            }
                          >
                            {signal.side === 'Buy' ? (
                              <ArrowUpRight />
                            ) : (
                              <ArrowDownRight />
                            )}
                            {signal.side}
                          </span>
                        </td>
                        <td>{label(signal.minutes)}</td>
                        <td>{price(signal.entry)}</td>
                        <td>{price(signal.stop)}</td>
                        <td>{price(signal.target)}</td>
                        <td>
                          {new Date(signal.confirmed)
                            .toISOString()
                            .slice(5, 10)}{' '}
                          {time(signal.confirmed)}
                        </td>
                        <td>{delivery}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            {!history.length && (
              <div className="empty">
                No confirmed setups yet. Alerts appear after two confirmation
                candles close.
              </div>
            )}
          </section>
        ) : (
          <section className="panel guide">
            <h2>
              <ChartCandlestick />
              Block + two confirmations
            </h2>
            <p>
              Two consecutive candles move in the same direction with
              progressing closes. A single opposite candle defines the block,
              including its wicks.
            </p>
            <h3>Buy</h3>
            <p>
              After two green candles, look for one red block. Both green
              confirmations must hold its low. The second must close above the
              block and the first confirmation’s close.
            </p>
            <h3>Sell</h3>
            <p>
              After two red candles, look for one green block. Both red
              confirmations must hold its high. The second must close below the
              block and the first confirmation’s close.
            </p>
            <h3>Risk and reuse</h3>
            <p>
              The midpoint is the limit level. The initial stop sits 25% of the
              block height beyond the far edge. The target is four times initial
              risk. A break of the preceding two-candle extreme marks a stronger
              setup.
            </p>
            <p>
              Each block is used once. Simulated positions trail behind new
              same-direction blocks. After a stop, that direction waits for a
              fresh break of the prior extreme. These are alerts, not broker
              orders.
            </p>
            <h3>Chart</h3>
            <p>
              Bars below the chart show each candle’s high–low range. Percentage
              changes use up to 74 complete candles. Only the last two untouched
              zones in view are drawn. Times are UTC.
            </p>
          </section>
        )}
        <footer>
          <Activity />
          {sample
            ? 'Illustrative data only · No example alerts are sent'
            : `Last scan ${new Date(checked).toISOString().slice(0, 16).replace('T', ' ')} UTC`}
          <span>Alerts only · No trade execution</span>
        </footer>
      </main>
      <dialog ref={dialog}>
        <div className="sectionHead">
          <h2>
            {selected
              ? `${selected.symbol} · ${selected.side} · ${label(selected.minutes)}`
              : 'Scanner settings'}
          </h2>
          <button
            className="plain"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        {selected ? (
          <>
            <p>
              {selected.source} · {new Date(selected.confirmed).toUTCString()}
            </p>
            <p>
              {selected.strong ? 'Structure break' : 'Standard confirmation'}
            </p>
            <p>
              Block: {price(selected.low)} – {price(selected.high)}
            </p>
            <p>
              Entry: {price(selected.entry)}
              <br />
              Initial stop: {price(selected.stop)}
              <br />
              4R target: {price(selected.target)}
            </p>
            <button
              className="primary"
              onClick={() => {
                setSymbol(selected.symbol)
                setMinutes(selected.minutes)
                setFilter('All')
                navigate('Scanner')
                dialog.current?.close()
              }}
            >
              Open market
            </button>
          </>
        ) : (
          <>
            <p>
              GitHub Actions:{' '}
              {report?.configured
                ? 'Configured'
                : report
                  ? 'Off — signals are saved, not sent'
                  : 'Status unavailable'}
            </p>
            <p>
              Scheduled every five minutes, around the clock. Only complete,
              current candles qualify. A GitHub acceptance is not proof the bot
              delivered a message.
            </p>
            <p>
              Feeds: Kraken, Yahoo Finance and Dukascopy. Missing or delayed
              data can prevent alerts.
            </p>
            {!!checked && (
              <button
                className="primary"
                onClick={() => {
                  setDemo(!demo)
                  dialog.current?.close()
                }}
              >
                {demo ? 'Show scan results' : 'Explore example data'}
              </button>
            )}
          </>
        )}
      </dialog>
    </>
  )
}
