import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import FilmForm, { type FilmFields } from './FilmForm.tsx'
import FilmView from './FilmView.tsx'
import { loadFilms, mergeFilms, onFilmsChangedElsewhere, parseFilms, saveFilms, serializeFilms, type Film } from './films.ts'
import Panel from './Panel.tsx'
import PhoneTimeline from './PhoneTimeline.tsx'
import Timeline, { filmSpan, ZOOMS, type Axis } from './Timeline.tsx'
import { clearDraft, readDraft } from './useDraft.ts'
import { formatRange, formatYear } from './years.ts'

const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function useHash() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const read = () => setHash(location.hash)
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])
  return hash
}
const PHONE = matchMedia('(max-width: 700px)')
function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      PHONE.addEventListener('change', notify)
      return () => PHONE.removeEventListener('change', notify)
    },
    () => PHONE.matches,
  )
}
const go = (path: string) => { location.hash = path }

const LAST_EXPORT = 'movies.dernierExport'
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export default function App() {
  const [films, setFilms] = useState(loadFilms)
  const [axis, setAxis] = useState<Axis>('story')
  const [zoomIndex, setZoomIndex] = useState(0)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState('')
  const [lastExport, setLastExport] = useState(() => localStorage.getItem(LAST_EXPORT))
  const fileInput = useRef<HTMLInputElement>(null)
  const hash = useHash()
  const phone = usePhone()

  useEffect(() => onFilmsChangedElsewhere(() => setFilms(loadFilms())), [])

  const openId = hash.match(/^#\/film\/(.+)$/)?.[1] ?? null
  const open = films.find((f) => f.id === openId) ?? null
  const creating = hash === '#/nouveau'

  // Une modification laissée en plan se rouvre là où elle en était.
  useEffect(() => setEditing(openId !== null && readDraft(openId) !== null), [openId])

  const commit = (next: Film[]): boolean => {
    try {
      saveFilms(next)
    } catch {
      setMessage("L'enregistrement a échoué : le stockage du navigateur est plein ou bloqué.")
      return false
    }
    setFilms(next)
    setMessage('')
    // Demande au navigateur de ne pas effacer les films pour gagner de la place
    navigator.storage?.persist?.().catch(() => {})
    return true
  }
  const update = (id: string, changes: Partial<Film>) =>
    commit(films.map((f) => (f.id === id ? { ...f, ...changes, updatedAt: new Date().toISOString() } : f)))

  const create = (fields: FilmFields) => {
    const now = new Date().toISOString()
    const film: Film = { ...fields, id: crypto.randomUUID(), notes: [], createdAt: now, updatedAt: now }
    if (!commit([...films, film])) return false
    go(`/film/${film.id}`)
    return true
  }
  const remove = (id: string) => {
    if (!commit(films.filter((f) => f.id !== id))) return
    clearDraft(id)
    clearDraft(`note.${id}`)
    go('/')
  }

  const exported = () => {
    const now = new Date().toISOString()
    try { localStorage.setItem(LAST_EXPORT, now) } catch { /* l'export lui-même a réussi */ }
    setLastExport(now)
  }
  const exportFilms = async () => {
    const name = `mes-films-${new Date().toISOString().slice(0, 10)}.json`
    const file = new File([serializeFilms(films)], name, { type: 'application/json' })
    // Dans l'app installée sur iPhone, le partage permet « Enregistrer dans Fichiers ».
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        exported()
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setMessage("L'export a échoué. Réessaie.")
      }
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    exported()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const importFilms = async (file: File) => {
    try {
      const incoming = parseFilms(await file.text())
      if (commit(mergeFilms(films, incoming))) {
        setMessage(`${incoming.length} ${incoming.length > 1 ? 'films lus' : 'film lu'} dans la sauvegarde.`)
      }
    } catch {
      setMessage("Ce fichier n'est pas une sauvegarde de films.")
    }
  }

  const matches = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean)
    if (!words.length) return null
    return new Set(
      films
        .filter((f) => {
          const text = plain([f.title, f.release, f.storyStart && formatRange(f.storyStart, f.storyEnd), f.summary, f.opinion, ...f.notes.map((n) => n.text)].join(' '))
          return words.every((w) => text.includes(w))
        })
        .map((f) => f.id),
    )
  }, [films, query])

  const listed = useMemo(() => {
    const at = (f: Film) => filmSpan(f, axis)?.start ?? Infinity
    return films
      .filter((f) => !matches || matches.has(f.id))
      .sort((a, b) => (at(a) === at(b) ? a.title.localeCompare(b.title, 'fr') : at(a) - at(b)))
  }, [films, matches, axis])

  const count = films.length > 1 ? `${films.length} films` : '1 film'
  const axisSwitch = (
    <div className="axis" role="group" aria-label="Placer les films selon">
      <button aria-pressed={axis === 'story'} onClick={() => setAxis('story')}>{phone ? 'Époque' : 'Époque racontée'}</button>
      <button aria-pressed={axis === 'release'} onClick={() => setAxis('release')}>{phone ? 'Sortie' : 'Date de sortie'}</button>
    </div>
  )
  const addButton = <button className="primary" onClick={() => go('/nouveau')}>Ajouter un film</button>
  const search = (
    <input type="search" placeholder={phone ? `Chercher parmi ${count}` : 'Chercher'} aria-label="Chercher dans les films et les notes" value={query} onChange={(e) => setQuery(e.target.value)} />
  )
  const rows = phone ? listed.filter((f) => filmSpan(f, axis) === null) : listed

  return (
    <>
      <header className="top">
        <h1>Mes films</h1>
        {phone ? films.length > 0 && <button className="secondary" onClick={exportFilms}>Exporter</button> : (
          <>
            {axisSwitch}
            <div className="zoom" role="group" aria-label="Zoom de la fresque">
              <button onClick={() => setZoomIndex(zoomIndex - 1)} disabled={zoomIndex === 0} aria-label="Dézoomer">−</button>
              <button onClick={() => setZoomIndex(zoomIndex + 1)} disabled={zoomIndex === ZOOMS.length - 1} aria-label="Zoomer">+</button>
            </div>
            {addButton}
          </>
        )}
      </header>

      <main>
        {phone && films.length > 0 && <div className="phone-search">{search}</div>}
        {films.length === 0 && (
          <section className="empty">
            <p>Ajoute un premier film et donne l'époque qu'il raconte : il prendra sa place sur la frise.</p>
            <button className="link" onClick={() => fileInput.current!.click()}>Importer une sauvegarde</button>
          </section>
        )}
        {phone ? (
          (films.length === 0 || listed.length > rows.length) && <PhoneTimeline films={listed} axis={axis} focusId={openId} />
        ) : (
          <Timeline films={films} axis={axis} matches={matches} focusId={openId} zoom={ZOOMS[zoomIndex]} onOpen={(id) => go(`/film/${id}`)} />
        )}

        {films.length > 0 && (
          <section className="list" aria-label="Liste des films">
            {!phone && <div className="list-head"><h2>{count}</h2>{search}</div>}
            {phone && rows.length > 0 && <h2>À situer</h2>}
            {listed.length === 0 && <p className="missing">Aucun film ne correspond à « {query} ».</p>}
            <ul>
              {rows.map((film) => (
                <li key={film.id}>
                  <a href={`#/film/${film.id}`}>
                    <span className="row-title">{film.title}</span>
                    <span className="row-story">{film.storyStart === null ? 'Époque à situer' : formatRange(film.storyStart, film.storyEnd)}</span>
                    <span className="row-release">{film.release === null ? '' : `Sorti en ${formatYear(film.release)}`}</span>
                  </a>
                </li>
              ))}
            </ul>
            <footer>
              <p>Les films sont enregistrés sur cet appareil. {lastExport ? `Dernier export le ${day.format(new Date(lastExport))}.` : 'Exporte-les de temps en temps pour en garder une copie.'}</p>
              <button className="link" onClick={exportFilms}>Exporter</button>
              <button className="link" onClick={() => fileInput.current!.click()}>Importer</button>
            </footer>
          </section>
        )}
      </main>
      {phone && <div className="dock">{axisSwitch}{addButton}</div>}

      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) importFilms(file)
        }}
      />

      {(creating || open) && (
        <Panel key={open?.id ?? 'nouveau'} onClose={() => go('/')}>
          {message && <p className="error" role="alert">{message}</p>}
          {creating && <FilmForm film={null} onSave={create} onCancel={() => go('/')} />}
          {open && editing && (
            <FilmForm
              film={open}
              onSave={(fields) => { const ok = update(open.id, fields); if (ok) setEditing(false); return ok }}
              onCancel={() => setEditing(false)}
            />
          )}
          {open && !editing && (
            <FilmView film={open} onEdit={() => setEditing(true)} onDelete={() => remove(open.id)} onNotes={(notes) => update(open.id, { notes })} />
          )}
        </Panel>
      )}
      {message && !creating && !open && (
        <div className="toast" role="status">
          {message} <button className="link" onClick={() => setMessage('')}>Fermer</button>
        </div>
      )}
    </>
  )
}
