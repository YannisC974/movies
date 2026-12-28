import { useState } from 'react'
import type { Film, Note } from './films.ts'
import { useDraft } from './useDraft.ts'
import { formatRange, formatYear } from './years.ts'

const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

type Props = {
  film: Film
  onEdit: () => void
  onDelete: () => void
  onNotes: (notes: Note[]) => boolean
}

export default function FilmView({ film, onEdit, onDelete, onNotes }: Props) {
  const [text, setText, resetText] = useDraft(`note.${film.id}`, '')
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null)

  const addNote = () => {
    if (!text.trim()) return
    const note = { id: crypto.randomUUID(), text: text.trim(), createdAt: new Date().toISOString() }
    if (onNotes([note, ...film.notes])) resetText()
  }
  const saveNote = () => {
    if (!editing?.text.trim()) return
    if (onNotes(film.notes.map((n) => (n.id === editing.id ? { ...n, text: editing.text.trim() } : n)))) setEditing(null)
  }

  return (
    <article className="view">
      <h2 id="panel-title">{film.title}</h2>
      <dl className="facts">
        <div>
          <dt>Époque racontée</dt>
          <dd>{film.storyStart === null ? 'À situer' : formatRange(film.storyStart, film.storyEnd)}</dd>
        </div>
        <div>
          <dt>Sortie</dt>
          <dd>{film.release === null ? 'Non renseignée' : formatYear(film.release)}</dd>
        </div>
      </dl>
      <h3>Résumé</h3>
      {film.summary ? <p className="prose">{film.summary}</p> : <p className="missing">Pas encore de résumé.</p>}
      <h3>Ce que j'en ai pensé</h3>
      {film.opinion ? <p className="prose">{film.opinion}</p> : <p className="missing">Pas encore d'avis.</p>}

      <h3 id="notes-title">Notes et contexte</h3>
      <form className="note-form" onSubmit={(e) => { e.preventDefault(); addNote() }}>
        <textarea
          aria-labelledby="notes-title"
          placeholder="Quelque chose appris depuis sur le film ou son époque"
          rows={text ? 4 : 2}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {text.trim() && <button className="primary">Ajouter la note</button>}
      </form>
      <ul className="notes">
        {film.notes.map((note) => (
          <li key={note.id}>
            {editing?.id === note.id ? (
              <form onSubmit={(e) => { e.preventDefault(); saveNote() }}>
                <textarea
                  aria-label="Modifier la note"
                  rows={4}
                  autoFocus
                  value={editing.text}
                  onChange={(e) => setEditing({ id: note.id, text: e.target.value })}
                />
                <div className="actions">
                  <button className="primary">Enregistrer</button>
                  <button type="button" className="quiet" onClick={() => setEditing(null)}>Annuler</button>
                </div>
              </form>
            ) : (
              <>
                <p className="prose">{note.text}</p>
                <div className="note-meta">
                  <time dateTime={note.createdAt}>{day.format(new Date(note.createdAt))}</time>
                  <button className="link" onClick={() => setEditing({ id: note.id, text: note.text })}>Modifier</button>
                  <button
                    className="link"
                    onClick={() => confirm('Supprimer cette note ?') && onNotes(film.notes.filter((n) => n.id !== note.id))}
                  >
                    Supprimer
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="actions view-actions">
        <button className="secondary" onClick={onEdit}>Modifier le film</button>
        <button className="quiet" onClick={() => confirm(`Supprimer « ${film.title} » et ses notes ?`) && onDelete()}>Supprimer</button>
      </div>
    </article>
  )
}
