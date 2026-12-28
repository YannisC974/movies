import { useState } from 'react'

/** Texte en cours de saisie, conservé tant qu'il n'est pas enregistré ou abandonné. */
export function readDraft<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(`movies.brouillon.${key}`) ?? 'null')
  } catch {
    return null
  }
}

export function clearDraft(key: string) {
  localStorage.removeItem(`movies.brouillon.${key}`)
}

export function useDraft<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readDraft<T>(key) ?? initial)
  const update = (next: T) => {
    setValue(next)
    try {
      localStorage.setItem(`movies.brouillon.${key}`, JSON.stringify(next))
    } catch {
      // Stockage plein ou bloqué : la saisie reste à l'écran.
    }
  }
  const reset = () => {
    clearDraft(key)
    setValue(initial)
  }
  return [value, update, reset] as const
}
