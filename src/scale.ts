/**
 * Échelle de la frise. L'histoire est très inégalement remplie par le cinéma :
 * chaque période reçoit donc une largeur selon ses films, et reste linéaire à l'intérieur.
 */
export type Period = { name: string; start: number; end: number }
export type Span = { start: number; end: number }
export type Band = Period & { x: number; width: number; ticks: { year: number; x: number }[] }
export type Scale = { bands: Band[]; width: number; x: (year: number) => number }

export function storyPeriods(spans: Span[], thisYear: number): Period[] {
  const min = Math.min(...spans.map((s) => s.start), 0)
  const max = Math.max(...spans.map((s) => s.end), 0)
  const periods: Period[] = [
    { name: 'Antiquité', start: -3300, end: 476 },
    { name: 'Moyen Âge', start: 476, end: 1492 },
    { name: 'Temps modernes', start: 1492, end: 1789 },
    { name: 'XIXᵉ siècle', start: 1789, end: 1914 },
    { name: 'Guerres mondiales', start: 1914, end: 1946 },
    { name: 'Après-guerre', start: 1946, end: 2000 },
    { name: 'XXIᵉ siècle', start: 2000, end: thisYear + 1 },
  ]
  // L'Antiquité ne s'étire que jusqu'au premier film, pour ne pas écraser la suite.
  if (min >= -3300) periods[0].start = Math.min(-800, Math.floor(min / 100) * 100)
  else periods.unshift({ name: 'Préhistoire', start: Math.floor(min * 1.05), end: -3300 })
  if (max > thisYear) {
    periods.push({ name: 'Futur', start: thisYear + 1, end: Math.max(thisYear + 30, Math.ceil((max + 1) / 10) * 10) })
  }
  return periods
}

export function decadePeriods(spans: Span[], thisYear: number): Period[] {
  const years = spans.map((s) => s.start)
  const first = Math.floor(Math.min(...years, thisYear - 30) / 10) * 10
  const last = Math.floor(Math.max(...years, thisYear) / 10) * 10
  const periods: Period[] = []
  for (let d = first; d <= last; d += 10) periods.push({ name: `Années ${d}`, start: d, end: d + 10 })
  return periods
}

function niceStep(rough: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)))
  return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!
}

export function buildScale(periods: Period[], spans: Span[], minWidth: number, zoom: number): Scale {
  const weights = periods.map((p) => {
    const count = spans.filter((s) => s.start >= p.start && s.start < p.end).length
    return count ? 210 + 60 * Math.min(count, 10) : 130
  })
  const natural = weights.reduce((a, b) => a + b, 0)
  const factor = Math.max(1, minWidth / natural) * zoom

  let cursor = 0
  const bands = periods.map((p, i): Band => {
    const x = cursor
    const width = weights[i] * factor
    cursor += width
    const perYear = width / (p.end - p.start)
    const gap = p.start < 0 ? 110 : 64
    const step = niceStep(gap / perYear)
    const ticks = [{ year: p.start, x }]
    for (let y = Math.ceil(p.start / step) * step; y < p.end; y += step) {
      const tx = x + (y - p.start) * perYear
      if (tx - x >= gap && x + width - tx >= gap) ticks.push({ year: y, x: tx })
    }
    return { ...p, x, width, ticks }
  })

  const x = (year: number) => {
    const band = bands.find((b) => year < b.end) ?? bands[bands.length - 1]
    const ratio = (year - band.start) / (band.end - band.start)
    return band.x + Math.min(1, Math.max(0, ratio)) * band.width
  }
  return { bands, width: cursor, x }
}

/** Range chaque élément sur la première ligne libre, de gauche à droite. */
export function assignLanes(items: { x: number; width: number }[], gap: number): number[] {
  const ends: number[] = []
  return items.map(({ x, width }) => {
    let lane = ends.findIndex((end) => end + gap <= x)
    if (lane < 0) lane = ends.length
    ends[lane] = x + width
    return lane
  })
}

/** Espace entre deux dates sur la fresque verticale : grandit avec l'écart, sans jamais vider l'écran. */
export function yearGap(years: number): number {
  return Math.round(Math.min(72, 10 * Math.log2(1 + years)))
}

/** Hauteur où s'arrête un récit, d'après la place des dates déjà posées (triées, dont le début du récit). */
export function endPosition(anchors: { year: number; top: number; bottom: number }[], end: number, bottom: number): number {
  const next = anchors.findIndex((a) => a.year > end)
  const before = anchors[next < 0 ? anchors.length - 1 : next - 1]
  if (before.year === end) return before.bottom
  if (next < 0) return bottom
  const after = anchors[next]
  return before.bottom + ((end - before.year) / (after.year - before.year)) * (after.top - before.bottom)
}
