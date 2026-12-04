import { useState } from 'react'
import {
  Link2,
  Monitor,
  FolderOpen,
  ChevronDown,
  ArrowRight,
} from 'lucide-react'
import { audio } from '../audio/player'
import { useText } from '../i18n'
export default function Inputs({ folder }: { folder: () => void }) {
  const t = useText(),
    [open, setOpen] = useState(false),
    [url, setUrl] = useState(false),
    [value, setValue] = useState('')
  return (
    <div className="input-more">
      <button
        className="morebtn"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t('More inputs', '更多来源')}
        <ChevronDown />
      </button>
      {open && (
        <div className="inputmenu panel">
          <button
            onClick={() => {
              folder()
              setOpen(false)
            }}
          >
            <FolderOpen />
            {t('Open folder', '打开文件夹')}
          </button>
          <button
            onClick={() => {
              setUrl(true)
              setOpen(false)
            }}
          >
            <Link2 />
            {t('Audio URL', '音频直链')}
          </button>
          {typeof navigator.mediaDevices?.getDisplayMedia === 'function' && (
            <button
              onClick={() => {
                void audio.capture('system')
                setOpen(false)
              }}
            >
              <Monitor />
              {t('Tab / system audio', '标签页 / 系统音频')}
            </button>
          )}
        </div>
      )}
      {url && (
        <form
          className="urlform panel"
          onSubmit={(e) => {
            e.preventDefault()
            void audio.addUrl(value)
            setUrl(false)
            setValue('')
          }}
        >
          <label>
            {t('Audio URL', '音频直链')}
            <input
              autoFocus
              required
              type="url"
              placeholder="https://…"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <button title={t('Load URL', '加载直链')}>
            <ArrowRight />
          </button>
          <button type="button" onClick={() => setUrl(false)}>
            {t('Cancel', '取消')}
          </button>
        </form>
      )}
    </div>
  )
}
