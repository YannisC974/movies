/** Une année est un entier non nul ; les années négatives sont avant notre ère. */

/** Lit « 1944 », « -52 » ou « 52 av. J.-C. ». Vide : null. Illisible : undefined. */
export function parseYear(input: string): number | null | undefined {
  const text = input.trim()
  if (!text) return null
  const match = text.match(/^([-−–])?\s*(\d[\d\s]*?)\s*(av(ant)?\b.*|ap(r[eè]s)?\b.*)?$/i)
  if (!match) return undefined
  const value = Number(match[2].replace(/\s/g, ''))
  if (!value || !Number.isSafeInteger(value)) return undefined
  const before = Boolean(match[1]) || /^av/i.test(match[3] ?? '')
  return before ? -value : value
}

const digits = (n: number) => (n >= 10000 ? n.toLocaleString('fr-FR') : String(n))

export function formatYear(year: number): string {
  return year < 0 ? `${digits(-year)} av. J.-C.` : digits(year)
}

export function formatRange(start: number, end: number | null): string {
  if (end === null || end === start) return formatYear(start)
  if (start < 0 && end < 0) return `${digits(-start)} – ${formatYear(end)}`
  return `${formatYear(start)} – ${formatYear(end)}`
}
