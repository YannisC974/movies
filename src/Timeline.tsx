import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Film } from './films.ts'
import { assignLanes, buildScale, decadePeriods, storyPeriods, type Span } from './scale.ts'
import { formatRange, formatYear } from './years.ts'

export type Axis = 'story' | 'release'

export function filmSpan(film: Film, axis: Axis): Span | null {
  if (axis === 'release') return film.release === null ? null : { start: film.release, end: film.release }
  return film.storyStart === null ? null : { start: film.storyStart, end: film.storyEnd ?? film.storyStart }
}

const LANE = 58
const HEAD = 44
const FOOT = 40
const MAX_LABEL = 250
export const ZOOMS = [1, 1.5, 2.25, 3.5, 5, 8]

const canvas = document.createElement('canvas').getContext('2d')
function measure(text: string, font: string) {
  if (!canvas) return text.length * 9
  canvas.font = font
  return canvas.measureText(text).width
}

type Props = {
  films: Film[]
  axis: Axis
  matches: Set<string> | null
  focusId: string | null
  zoom: number
  onOpen: (id: string) => void
}

export default function Timeline({ films, axis, matches, focusId, zoom, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const [viewportWidth, setViewportWidth] = useState(1000)
  const [active, setActive] = useState<string | null>(null)
  const [fontReady, setFontReady] = useState(false)
  // Point de la frise au milieu de l'écran, gardé en place quand on zoome
  const centerRatio = useRef<number | null>(null)
  const shownZoom = useRef(zoom)

  useLayoutEffect(() => {
    const el = scroller.current!
    const read = () => setViewportWidth(el.clientWidth)
    read()
    const observer = new ResizeObserver(read)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    document.fonts.load('600 16px "Archivo Variable"').finally(() => setFontReady(true))
  }, [])

  const { scale, items, lanes, width } = useMemo(() => {
    const placed = films
      .map((film) => ({ film, span: filmSpan(film, axis) }))
      .filter((p): p is { film: Film; span: Span } => p.span !== null)
      .sort((a, b) => a.span.start - b.span.start || a.span.end - b.span.end || a.film.title.localeCompare(b.film.title, 'fr'))
    const spans = placed.map((p) => p.span)
    const thisYear = new Date().getFullYear()
    const periods = axis === 'story' ? storyPeriods(spans, thisYear) : decadePeriods(spans, thisYear)
    const scale = buildScale(periods, spans, viewportWidth, zoom)

    const items = placed.map(({ film, span }) => {
      const x = scale.x(span.start)
      const bar = Math.max(10, scale.x(span.end + 1) - x)
      const dates = formatRange(span.start, span.end)
      const label = Math.min(
        MAX_LABEL,
        Math.ceil(Math.max(measure(film.title, '600 16px "Archivo Variable"'), measure(dates, '400 13px "Archivo Variable"'))) + 6,
      )
      return { film, span, dates, x, bar, width: Math.max(bar, label) }
    })
    const laneOf = assignLanes(items, 18)
    return {
      scale,
      items: items.map((item, i) => ({ ...item, lane: laneOf[i] })),
      lanes: Math.max(0, ...laneOf.map((l) => l + 1)),
      width: Math.max(scale.width, ...items.map((i) => i.x + i.width + 16)),
    }
    // fontReady : les largeurs de titres changent quand la police est chargée
  }, [films, axis, viewportWidth, zoom, fontReady])

  const height = HEAD + lanes * LANE + FOOT + 12

  // Lu pendant le rendu, tant que la page affiche encore l'ancienne largeur
  if (shownZoom.current !== zoom && scroller.current) {
    const el = scroller.current
    centerRatio.current = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth
  }

  useLayoutEffect(() => {
    shownZoom.current = zoom
    const el = scroller.current!
    if (centerRatio.current === null) return
    el.scrollLeft = centerRatio.current * width - el.clientWidth / 2
    centerRatio.current = null
  }, [width, zoom])

  // Les films s'empilent depuis l'axe : on part du bas quand la pile dépasse l'écran.
  useLayoutEffect(() => {
    scroller.current!.scrollTop = scroller.current!.scrollHeight
  }, [height])

  useEffect(() => {
    if (!focusId) return
    const el = scroller.current!
    const item = items.find((i) => i.film.id === focusId)
    if (!item) return
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches
    const top = el.scrollHeight - FOOT - (item.lane + 1) * LANE - el.clientHeight / 2
    el.scrollTo({ left: item.x - el.clientWidth / 3, top, behavior: smooth ? 'smooth' : 'auto' })
  }, [focusId, items])

  const current = items.find((i) => i.film.id === (active ?? focusId))

  return (
    <section className="fresco" aria-label={axis === 'story' ? 'Fresque des époques racontées' : 'Fresque des dates de sortie'}>
      <div
        className="fresco-scroll"
        ref={scroller}
        style={{ height: `clamp(320px, max(56dvh, ${height + 2}px), 82dvh)` }}
      >
        <div className="fresco-canvas" style={{ width, height }}>
          {scale.bands.map((band, i) => (
            <div
              key={band.name}
              className="band"
              style={{ left: band.x, width: i === scale.bands.length - 1 ? width - band.x : band.width }}
            >
              <span className="band-name">{band.name}</span>
            </div>
          ))}
          {current && <div className="reach" style={{ left: current.x, width: current.bar }} />}
          <ul>
            {items.map((item) => (
              <li key={item.film.id}>
                <button
                  className="mark"
                  data-faded={matches !== null && !matches.has(item.film.id)}
                  style={{ left: item.x, width: item.width, bottom: FOOT + 8 + item.lane * LANE }}
                  onClick={() => onOpen(item.film.id)}
                  onPointerEnter={() => setActive(item.film.id)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(item.film.id)}
                  onBlur={() => setActive(null)}
                  title={item.film.title}
                >
                  <span className="mark-title">{item.film.title}</span>
                  <span className="mark-dates">{item.dates}</span>
                  <span className="mark-bar" style={{ width: item.bar }} />
                </button>
              </li>
            ))}
          </ul>
          <div className="axis-line">
            {scale.bands.flatMap((band) =>
              band.ticks.map((tick, i) => (
                <span key={`${band.name}${tick.year}`} className={i ? 'tick' : 'tick tick-main'} style={{ left: tick.x }}>
                  {formatYear(tick.year || 1)}
                </span>
              )),
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
