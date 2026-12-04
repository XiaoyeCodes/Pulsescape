import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { useText } from '../i18n'
export default function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null),
    t = useText()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className="modal panel"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close()
        }
      }}
    >
      <h2>
        {title}
        <button title={t('Close', '关闭')} onClick={close}>
          <X />
        </button>
      </h2>
      {children}
    </dialog>
  )
}
