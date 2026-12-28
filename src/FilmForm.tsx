import { useState, type FormEvent } from 'react'
import type { Film } from './films.ts'
import { useDraft } from './useDraft.ts'
import { parseYear } from './years.ts'

export type FilmFields = Pick<Film, 'title' | 'release' | 'storyStart' | 'storyEnd' | 'summary' | 'opinion'>
type Errors = Partial<Record<'title' | 'release' | 'storyStart' | 'storyEnd', string>>

const YEAR_ERROR = 'Écris une année, par exemple 1944.'
const show = (year: number | null | undefined) => (year ? String(Math.abs(year)) : '')

/** Le pavé numérique de l'iPhone n'a pas de signe moins : un bouton indique « av. J.-C. ». */
const withEra = (year: number | null | undefined, before: boolean) => (year && before ? -Math.abs(year) : year)

type Props = { film: Film | null; onSave: (fields: FilmFields) => boolean; onCancel: () => void }

export default function FilmForm({ film, onSave, onCancel }: Props) {
  const [draft, setDraft, resetDraft] = useDraft(film?.id ?? 'nouveau', {
    title: film?.title ?? '',
    release: show(film?.release),
    storyStart: show(film?.storyStart),
    storyEnd: show(film?.storyEnd),
    startBC: (film?.storyStart ?? 0) < 0,
    endBC: (film?.storyEnd ?? 0) < 0,
    summary: film?.summary ?? '',
    opinion: film?.opinion ?? '',
  })
  const [errors, setErrors] = useState<Errors>({})

  const bind = (name: 'title' | 'release' | 'storyStart' | 'storyEnd' | 'summary' | 'opinion') => ({
    id: `f-${name}`,
    value: draft[name],
    onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [name]: e.target.value }),
  })
  const invalid = (name: keyof Errors) => ({
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `e-${name}` : undefined,
  })
  const message = (name: keyof Errors) =>
    errors[name] && <span className="error" id={`e-${name}`}>{errors[name]}</span>

  const toggleEra = (era: 'startBC' | 'endBC') => {
    const next = { ...draft, [era]: !draft[era] }
    // Un récit commencé avant notre ère y finit le plus souvent aussi.
    if (era === 'startBC' && !draft.storyEnd) next.endBC = next.startBC
    setDraft(next)
  }
  const yearField = (name: 'storyStart' | 'storyEnd', era: 'startBC' | 'endBC', label: string, example: string) => (
    <div>
      <label htmlFor={`f-${name}`} className="sub">{label}</label>
      <div className="year-input">
        <input {...bind(name)} {...invalid(name)} inputMode="numeric" placeholder={example} autoComplete="off" />
        <button type="button" aria-pressed={Boolean(draft[era])} aria-label={`${label} : avant Jésus-Christ`} onClick={() => toggleEra(era)}>av. J.-C.</button>
      </div>
      {message(name)}
    </div>
  )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const release = parseYear(draft.release)
    const storyStart = withEra(parseYear(draft.storyStart), draft.startBC)
    const storyEnd = withEra(parseYear(draft.storyEnd), draft.endBC)
    const found: Errors = {}
    if (!draft.title.trim()) found.title = 'Donne un titre au film.'
    if (release === undefined) found.release = YEAR_ERROR
    if (storyStart === undefined) found.storyStart = YEAR_ERROR
    if (storyEnd === undefined) found.storyEnd = YEAR_ERROR
    else if (storyEnd !== null && storyStart === null) found.storyStart = 'Indique aussi le début de la période.'
    else if (storyEnd !== null && storyStart && storyEnd < storyStart) found.storyEnd = 'La fin précède le début.'
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(`f-${first}`)?.focus()
      return
    }
    const saved = onSave({
      title: draft.title.trim(),
      release: release!,
      storyStart: storyStart!,
      storyEnd: storyEnd === storyStart ? null : storyEnd!,
      summary: draft.summary.trim(),
      opinion: draft.opinion.trim(),
    })
    if (saved) resetDraft()
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2 id="panel-title" className="form-heading">{film ? 'Modifier le film' : 'Nouveau film'}</h2>
      <div className="field">
        <label htmlFor="f-title">Titre</label>
        <input {...bind('title')} {...invalid('title')} className="input-title" autoFocus autoComplete="off" />
        {message('title')}
      </div>
      <fieldset className="field">
        <legend>Époque racontée</legend>
        <div className="years">
          {yearField('storyStart', 'startBC', 'Année ou début', '1939')}
          {yearField('storyEnd', 'endBC', "Fin, si c'est une période", '1945')}
        </div>
      </fieldset>
      <div className="field field-short">
        <label htmlFor="f-release">Année de sortie</label>
        <input {...bind('release')} {...invalid('release')} inputMode="numeric" autoComplete="off" />
        {message('release')}
      </div>
      <div className="field">
        <label htmlFor="f-summary">Résumé</label>
        <textarea {...bind('summary')} rows={5} />
      </div>
      <div className="field">
        <label htmlFor="f-opinion">Ce que j'en ai pensé</label>
        <textarea {...bind('opinion')} rows={5} />
      </div>
      <div className="actions">
        <button type="submit" className="primary">{film ? 'Enregistrer' : 'Ajouter le film'}</button>
        <button type="button" className="quiet" onClick={() => { resetDraft(); onCancel() }}>Annuler</button>
      </div>
    </form>
  )
}
