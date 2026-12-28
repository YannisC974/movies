export type Note = { id: string; text: string; createdAt: string }

export type Film = {
  id: string
  title: string
  /** Année de sortie */
  release: number | null
  /** Époque racontée : une année, ou une période si storyEnd est rempli */
  storyStart: number | null
  storyEnd: number | null
  summary: string
  opinion: string
  notes: Note[]
  createdAt: string
  updatedAt: string
}

const KEY = 'movies.films'

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const year = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v !== 0 ? v : null)

function toNote(v: any): Note | null {
  if (!v || !str(v.id) || !str(v.text)) return null
  return { id: v.id, text: v.text, createdAt: str(v.createdAt) || new Date().toISOString() }
}

function toFilm(v: any): Film | null {
  if (!v || !str(v.id) || !str(v.title).trim()) return null
  const now = new Date().toISOString()
  const storyStart = year(v.storyStart)
  const storyEnd = year(v.storyEnd)
  return {
    id: v.id,
    title: v.title,
    release: year(v.release),
    storyStart,
    storyEnd: storyStart !== null && storyEnd !== null && storyEnd > storyStart ? storyEnd : null,
    summary: str(v.summary),
    opinion: str(v.opinion),
    notes: Array.isArray(v.notes) ? v.notes.map(toNote).filter((n: Note | null) => n !== null) : [],
    createdAt: str(v.createdAt) || now,
    updatedAt: str(v.updatedAt) || now,
  }
}

export function parseFilms(json: string): Film[] {
  const data = JSON.parse(json)
  const list = Array.isArray(data) ? data : data?.films
  if (!Array.isArray(list)) throw new Error('Format inconnu')
  return list.map(toFilm).filter((f) => f !== null)
}

export function serializeFilms(films: Film[]): string {
  return JSON.stringify({ version: 1, films }, null, 2)
}

/** Réunit deux listes ; pour un même film, la version la plus récente gagne. */
export function mergeFilms(current: Film[], incoming: Film[]): Film[] {
  const byId = new Map(current.map((f) => [f.id, f]))
  for (const film of incoming) {
    const known = byId.get(film.id)
    if (!known || film.updatedAt > known.updatedAt) byId.set(film.id, film)
  }
  return [...byId.values()]
}

/* Le stockage passe uniquement par ces fonctions : c'est ici qu'on brancherait une base en ligne. */

export function loadFilms(): Film[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  try {
    return parseFilms(raw)
  } catch {
    // On garde une copie des données illisibles avant qu'elles ne soient remplacées.
    localStorage.setItem(`${KEY}.illisible`, raw)
    return []
  }
}

export function saveFilms(films: Film[]) {
  localStorage.setItem(KEY, serializeFilms(films))
}

export function onFilmsChangedElsewhere(callback: () => void) {
  const listener = (e: StorageEvent) => e.key === KEY && callback()
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
