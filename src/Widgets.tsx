import { useCallback, useEffect, useState, type KeyboardEvent } from 'react'
import {
  ArrowRight, CalendarDays, ChartPie, Cloud, CloudDrizzle, CloudFog, CloudLightning,
  CloudRain, CloudSnow, CloudSun, MapPin, Sun,
} from 'lucide-react'
import { CourseBadge, courseStyle } from './CourseBadge'
import { comparePriorityThenDue, localDate, shiftDay, type Assignment, type Course } from './assignments'
import {
  MISSISSAUGA, WEATHER_URL, loadCachedWeather, parseWeather, saveCachedWeather, weatherSummary,
  type WeatherData, type WeatherKind,
} from './weather'

const WIDGETS = [
  { id: 'progress', label: 'Weekly progress' },
  { id: 'next', label: 'Next week preview' },
  { id: 'weather', label: 'Mississauga weather' },
] as const

const ROTATE_MS = 30_000
const WEATHER_REFRESH_MS = 30 * 60_000

function WeatherGlyph({ kind }: { kind: WeatherKind }) {
  const Icon = {
    sun: Sun,
    'partly-cloudy': CloudSun,
    cloud: Cloud,
    fog: CloudFog,
    drizzle: CloudDrizzle,
    rain: CloudRain,
    snow: CloudSnow,
    storm: CloudLightning,
  }[kind]
  return <Icon className="weather-glyph" aria-hidden="true" />
}

function shortRange(first: string) {
  const start = localDate(first)
  const end = localDate(shiftDay(first, 6))
  const month = (d: Date) => d.toLocaleString('en-US', { month: 'short' })
  const from = `${month(start)} ${start.getDate()}`
  const to = start.getMonth() === end.getMonth() ? String(end.getDate()) : `${month(end)} ${end.getDate()}`
  return `${from} – ${to}`
}

interface WidgetDeckProps {
  first: string
  weekItems: Assignment[]
  allItems: Assignment[]
  courses: Course[]
  onOpenNextWeek: (nextFirst: string) => void
}

export function WidgetDeck({ first, weekItems, allItems, courses, onOpenNextWeek }: WidgetDeckProps) {
  const [index, setIndex] = useState(0)
  const [timerReset, setTimerReset] = useState(0)
  const [weather, setWeather] = useState<WeatherData | null>(() => loadCachedWeather())
  const [weatherState, setWeatherState] = useState<'loading' | 'ready' | 'error'>(() =>
    loadCachedWeather() ? 'ready' : 'loading',
  )

  const fetchWeather = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(WEATHER_URL, { signal })
      if (!response.ok) throw new Error('Weather fetch failed')
      const parsed = parseWeather(await response.json())
      if (!parsed) throw new Error('Weather payload invalid')
      setWeather(parsed)
      saveCachedWeather(parsed)
      setWeatherState('ready')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setWeatherState(prev => (prev === 'ready' ? 'ready' : 'error'))
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void fetchWeather(controller.signal)
    const interval = window.setInterval(() => { void fetchWeather() }, WEATHER_REFRESH_MS)
    return () => {
      controller.abort()
      window.clearInterval(interval)
    }
  }, [fetchWeather])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIndex(current => (current + 1) % WIDGETS.length)
    }, ROTATE_MS)
    return () => window.clearTimeout(timer)
  }, [index, timerReset])

  const rotate = () => {
    setIndex(current => (current + 1) % WIDGETS.length)
    setTimerReset(t => t + 1)
  }

  const selectSlide = (next: number) => {
    setIndex(next)
    setTimerReset(t => t + 1)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      rotate()
    }
  }

  const complete = weekItems.filter(item => item.status === 'Complete').length
  const inProgress = weekItems.filter(item => item.status === 'In progress').length
  const todo = weekItems.filter(item => item.status === 'To do').length
  const percent = weekItems.length ? Math.round(100 * complete / weekItems.length) : 0

  const nextFirst = shiftDay(first, 7)
  const nextDays = Array.from({ length: 7 }, (_, i) => shiftDay(nextFirst, i))
  const nextItems = allItems.filter(item => nextDays.includes(item.dueDate)).sort(comparePriorityThenDue)
  const previewItems = nextItems.slice(0, 3)
  const extraCount = Math.max(0, nextItems.length - previewItems.length)

  const current = WIDGETS[index]
  const summary = weather ? weatherSummary(weather.code) : null

  return (
    <section
      className="progress-panel widget-deck"
      data-widget={current.id}
      tabIndex={0}
      aria-label={`Widget deck: ${current.label}. Click to rotate.`}
      onClick={rotate}
      onKeyDown={onKeyDown}
    >
      <div className="widget-body" key={current.id}>
        {current.id === 'progress' && (
          <>
            <div className="widget-head">
              <h2><ChartPie />Weekly progress</h2>
            </div>
            <div className="progress-stats">
              <strong>{percent}%</strong>
              <span>{complete} of {weekItems.length} complete</span>
            </div>
            <div className="track"><div style={{ width: percent + '%' }} /></div>
            <div className="progress-breakdown" aria-label="Status breakdown">
              <div className="breakdown-item" data-status="To do">
                <i className="dot" aria-hidden="true" />
                <b>{todo}</b>
                <span>To do</span>
              </div>
              <div className="breakdown-item" data-status="In progress">
                <i className="dot" aria-hidden="true" />
                <b>{inProgress}</b>
                <span>In progress</span>
              </div>
              <div className="breakdown-item" data-status="Complete">
                <i className="dot" aria-hidden="true" />
                <b>{complete}</b>
                <span>Complete</span>
              </div>
            </div>
          </>
        )}

        {current.id === 'next' && (
          <>
            <div className="widget-head">
              <h2><CalendarDays />Next week</h2>
              <span className="widget-tag">{shortRange(nextFirst)}</span>
            </div>
            {previewItems.length > 0 ? (
              <>
                <ul className="next-list">
                  {previewItems.map(item => {
                    const dayShort = localDate(item.dueDate).toLocaleString('en-US', { weekday: 'short' })
                    const course = courses.find(c => c.id === item.classId)
                    return (
                      <li key={item.id} className={'next-row ' + item.severity} data-status={item.status}>
                        <span className="next-day">{dayShort}</span>
                        <div className="next-copy">
                          <span className="next-title" title={course ? course.name + ' · ' + item.title : item.title}>
                            {item.title}
                          </span>
                          {course && (
                            <span className="next-course" title={course.name}>
                              <CourseBadge {...courseStyle(course)} />
                              <span>{course.name}</span>
                            </span>
                          )}
                        </div>
                        <i className="next-status-dot" title={item.status} aria-label={item.status} />
                      </li>
                    )
                  })}
                </ul>
                <div className="next-meta">
                  <span>{extraCount > 0 ? `+${extraCount} more due` : `${nextItems.length} scheduled`}</span>
                  <button
                    type="button"
                    className="widget-link"
                    onClick={e => { e.stopPropagation(); onOpenNextWeek(nextFirst) }}
                  >
                    Open week<ArrowRight />
                  </button>
                </div>
              </>
            ) : (
              <div className="next-empty">
                <p>No assignments due next week</p>
                <button
                  type="button"
                  className="widget-link"
                  onClick={e => { e.stopPropagation(); onOpenNextWeek(nextFirst) }}
                >
                  Open next week<ArrowRight />
                </button>
              </div>
            )}
          </>
        )}

        {current.id === 'weather' && (
          <>
            <div className="widget-head">
              <h2><MapPin />{MISSISSAUGA.name}</h2>
              <span className="widget-tag">{MISSISSAUGA.region}</span>
            </div>
            {weather && summary ? (
              <>
                <div className="weather-hero">
                  <strong>{Math.round(weather.temp)}°C</strong>
                  <div className="weather-cond">
                    <WeatherGlyph kind={summary.kind} />
                    <span>{summary.label}</span>
                  </div>
                </div>
                <div className="weather-metrics">
                  <div className="weather-stat">
                    <span>Feels like</span>
                    <b>{Math.round(weather.feelsLike)}°</b>
                  </div>
                  <div className="weather-stat">
                    <span>High / Low</span>
                    <b>{Math.round(weather.high)}° / {Math.round(weather.low)}°</b>
                  </div>
                  <div className="weather-stat">
                    <span>Precip</span>
                    <b>{Math.round(weather.precip)}%</b>
                  </div>
                  <div className="weather-stat">
                    <span>Wind</span>
                    <b>{Math.round(weather.wind)} km/h</b>
                  </div>
                </div>
              </>
            ) : weatherState === 'loading' ? (
              <div className="weather-empty">Loading {MISSISSAUGA.name} weather…</div>
            ) : (
              <div className="weather-empty">
                <p>Weather unavailable offline</p>
                <button
                  type="button"
                  className="widget-link"
                  onClick={e => {
                    e.stopPropagation()
                    setWeatherState('loading')
                    void fetchWeather()
                  }}
                >
                  Retry
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="deck-footer" onClick={e => e.stopPropagation()}>
        <div className="deck-dots" role="group" aria-label="Choose widget">
          {WIDGETS.map((widget, i) => (
            <button
              key={widget.id}
              type="button"
              className="deck-dot"
              aria-label={'Show ' + widget.label}
              aria-pressed={i === index}
              onClick={() => selectSlide(i)}
            />
          ))}
        </div>
        <span className="deck-hint">{index + 1} / {WIDGETS.length}</span>
      </div>
    </section>
  )
}
