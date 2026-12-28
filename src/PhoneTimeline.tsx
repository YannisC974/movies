import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Film } from './films.ts'
import { assignLanes, decadePeriods, endPosition, storyPeriods, yearGap, type Span } from './scale.ts'
import { filmSpan, type Axis } from './Timeline.tsx'
import { formatRange, formatYear } from './years.ts'

type Entry = { film: Film; span: Span }
type Group = { year: number; gap: number; entries: Entry[] }
type Bar = { id: string; top: number; height: number; lane: number }

const LANE_WIDTH = 10
const RAILS_MAX = 64

/**
 * La fresque sur téléphone : le temps descend avec le doigt. Les films suivent le fil de la page,
 * puis on mesure leur place réelle pour tracer la durée de chaque récit à côté.
 */
export default function PhoneTimeline({ films, axis, focusId }: { films: Film[]; axis: Axis; focusId: string | null }) {
  const root = useRef<HTMLDivElement>(null)
  const [bars, setBars] = useState<Bar[]>([])

  const { sections, entries } = useMemo(() => {
    const entries = films
      .map((film) => ({ film, span: filmSpan(film, axis) }))
      .filter((e): e is Entry => e.span !== null)
      .sort((a, b) => a.span.start - b.span.start || a.span.end - b.span.end || a.film.title.localeCompare(b.film.title, 'fr'))
    const spans = entries.map((e) => e.span)
    const thisYear = new Date().getFullYear()
    const periods = axis === 'story' ? storyPeriods(spans, thisYear) : decadePeriods(spans, thisYear)

    const sections = periods.map((period) => {
      const groups: Group[] = []
      for (const entry of entries) {
        if (entry.span.start < period.start || entry.span.start >= period.end) continue
        const last = groups.at(-1)
        if (last?.year === entry.span.start) last.entries.push(entry)
        else groups.push({ year: entry.span.start, gap: last ? yearGap(entry.span.start - last.year) : 0, entries: [entry] })
      }
      return { period, groups }
    })
    if (entries.length === 0) return { sections, entries }
    // On ne montre pas les périodes vides avant le premier film ni après le dernier.
    const first = sections.findIndex((s) => s.groups.length)
    const last = sections.findLastIndex((s) => s.groups.length)
    return { sections: sections.slice(first, last + 1), entries }
  }, [films, axis])

  useLayoutEffect(() => {
    const el = root.current!
    const measure = () => {
      const origin = el.getBoundingClientRect().top
      const rows = new Map<string, { top: number; bottom: number }>()
      el.querySelectorAll<HTMLElement>('[data-film]').forEach((row) => {
        const box = row.getBoundingClientRect()
        rows.set(row.dataset.film!, { top: box.top - origin, bottom: box.bottom - origin })
      })
      const anchors: { year: number; top: number; bottom: number }[] = []
      for (const { film, span } of entries) {
        const row = rows.get(film.id)
        if (!row) return
        const last = anchors.at(-1)
        if (last?.year === span.start) last.bottom = row.bottom
        else anchors.push({ year: span.start, ...row })
      }
      const shapes = entries.map(({ film, span }) => {
        const top = rows.get(film.id)!.top + 14
        const end = span.end > span.start ? endPosition(anchors, span.end, el.clientHeight) - 8 : 0
        return { id: film.id, top, height: Math.max(8, end - top) }
      })
      const lanes = assignLanes(shapes.map((s) => ({ x: s.top, width: s.height })), 4)
      setBars(shapes.map((s, i) => ({ ...s, lane: lanes[i] })))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [entries])

  useEffect(() => {
    if (focusId) root.current!.querySelector(`[data-film="${CSS.escape(focusId)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [focusId])

  const laneCount = Math.max(1, ...bars.map((b) => b.lane + 1))
  const step = Math.min(LANE_WIDTH, RAILS_MAX / laneCount)

  return (
    <section
      ref={root}
      className="river"
      style={{ '--rails': `${laneCount * step + 6}px` } as React.CSSProperties}
      aria-label={axis === 'story' ? 'Fresque des époques racontées' : 'Fresque des dates de sortie'}
    >
      <div className="river-bars" aria-hidden="true">
        {bars.map((bar) => (
          <span
            key={bar.id}
            data-active={bar.id === focusId}
            style={{ top: bar.top, height: bar.height, left: bar.lane * step, width: Math.min(4, step - 1) }}
          />
        ))}
      </div>
      {sections.map(({ period, groups }) => (
        <section key={period.name} className="era" data-empty={groups.length === 0}>
          <h2>{period.name}</h2>
          {groups.map((group) => (
            <div className="moment" key={group.year} style={{ marginTop: group.gap }}>
              <Year year={group.year} />
              <ul>
                {group.entries.map(({ film, span }) => (
                  <li key={film.id}>
                    <a href={`#/film/${film.id}`} data-film={film.id}>
                      <span className="moment-title">{film.title}</span>
                      <span className="moment-dates">{subtitle(film, span, axis)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </section>
  )
}

function Year({ year }: { year: number }) {
  if (year > 0) return <p className="moment-year">{formatYear(year)}</p>
  const [number, era] = formatYear(year).split(' av.')
  return <p className="moment-year">{number}<small>av.{era}</small></p>
}

function subtitle(film: Film, span: Span, axis: Axis) {
  if (axis === 'release') return film.storyStart === null ? 'Époque à situer' : `Raconte ${formatRange(film.storyStart, film.storyEnd)}`
  const parts = []
  if (span.end > span.start) parts.push(`Jusqu'en ${formatYear(span.end)}`)
  if (film.release !== null) parts.push(parts.length ? `sorti en ${formatYear(film.release)}` : `Sorti en ${formatYear(film.release)}`)
  return parts.join(', ')
}
