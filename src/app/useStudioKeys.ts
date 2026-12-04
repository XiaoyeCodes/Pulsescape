import { useEffect, useState } from 'react'
import { audio } from '../audio/player'
import { player } from '../store/player'
import { selectEffect, studio } from '../store/studio'
import { collection } from '../visuals/core/catalog'
import { different } from '../visuals/core/vj'
export function fullscreen() {
  if (document.fullscreenElement) return document.exitFullscreen()
  return document.querySelector<HTMLElement>('.stage')?.requestFullscreen()
}
export function useStudioKeys(
  playing: boolean,
  enabled: boolean,
  toggleDebug: () => void,
  dialogOpen: boolean,
) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setHidden(false)
      clearTimeout(timer)
      if (playing && enabled && !dialogOpen)
        timer = setTimeout(() => {
          if (
            !document.querySelector('dialog[open]') &&
            !document.activeElement?.matches('input,textarea,select,summary') &&
            !document.querySelector(
              '.actionmenu,.inputmenu,.controlscroll:focus-within',
            )
          )
            setHidden(true)
        }, 3000)
    }
    const key = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        document.querySelector('dialog[open]')
      )
        return
      if (
        (e.target as HTMLElement).closest(
          'input,select,textarea,[contenteditable=true]',
        )
      )
        return
      const k = e.key.toLowerCase()
      if (k === 'h' && enabled) {
        setHidden((v) => !v)
        clearTimeout(timer)
        return
      }
      wake()
      if (k === 'd') {
        toggleDebug()
        return
      }
      if (k === ' ') {
        if ((e.target as HTMLElement).closest('button,summary')) return
        e.preventDefault()
        audio.toggle()
      } else if (k === 'arrowleft' || k === 'arrowright') {
        e.preventDefault()
        audio.seek(audio.position() + (k === 'arrowright' ? 5 : -5))
      } else if (k === 'arrowup' || k === 'arrowdown') {
        e.preventDefault()
        audio.volume(player().volume + (k === 'arrowup' ? 0.05 : -0.05))
      } else if (enabled && /^[1-9]$/.test(k)) {
        const choice = collection(studio().engine)[+k - 1]
        if (choice) selectEffect(choice.id)
      } else if (enabled && k === 'r')
        selectEffect(different(collection(studio().engine), studio().effect))
      else if (enabled && k === 'f') {
        e.preventDefault()
        void fullscreen()?.catch(() => {})
      }
    }
    const touch = wake
    wake()
    window.addEventListener('pointermove', wake)
    window.addEventListener('pointerdown', touch)
    window.addEventListener('focusin', wake)
    window.addEventListener('keydown', key)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('pointerdown', touch)
      window.removeEventListener('focusin', wake)
      window.removeEventListener('keydown', key)
    }
  }, [playing, enabled, toggleDebug, dialogOpen])
  return { hidden, show: () => setHidden(false) }
}
