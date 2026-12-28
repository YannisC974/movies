import { useEffect, useRef, type ReactNode } from 'react'

export default function Panel({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    if (dialog.open) return
    dialog.showModal()
    // showModal() place le curseur sur « Fermer » ; dans un formulaire, on veut le titre.
    dialog.querySelector<HTMLInputElement>('.input-title')?.focus()
  }, [])

  return (
    <dialog
      ref={ref}
      className="panel"
      aria-labelledby="panel-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => e.target === ref.current && onClose()}
    >
      <div className="panel-body">
        <button className="close" onClick={onClose} aria-label="Fermer">×</button>
        {children}
      </div>
    </dialog>
  )
}
