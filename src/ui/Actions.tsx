import { useEffect, useRef, useState } from 'react'
import {
  AudioLines,
  Download,
  ChevronDown,
  Camera,
  Video,
  Link2,
  Square,
} from 'lucide-react'
import { useStudio } from '../store/studio'
import { useText } from '../i18n'
import { notify } from '../store/player'
import { currentConfig, toHash } from '../utils/presets'
import {
  screenshot,
  record,
  canRecord,
  download,
  type Recording,
} from '../utils/export'
import Dialog from './Dialog'
export default function Actions() {
  const t = useText(),
    auto = useStudio((s) => s.auto),
    [open, setOpen] = useState(false),
    [modal, setModal] = useState(''),
    [value, setValue] = useState(''),
    [seconds, setSeconds] = useState(15),
    [height, setHeight] = useState(720),
    [recording, setRecording] = useState(false),
    session = useRef<Recording>(),
    group = useRef<HTMLDivElement>(null)
  useEffect(() => () => session.current?.stop(), [])
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
        if (!group.current?.contains(e.target as Node)) setOpen(false)
      },
      escape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false)
      }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  async function share() {
    setOpen(false)
    const url = new URL(location.href)
    url.hash = toHash(currentConfig())
    try {
      await navigator.clipboard.writeText(url.href)
      notify(t('Share link copied', '分享链接已复制'))
    } catch {
      setValue(url.href)
      setModal('share')
    }
  }
  async function start() {
    setModal('')
    try {
      const r = await record(seconds, height)
      session.current = r
      setRecording(true)
      const blob = await r.finished
      download(blob, 'Pulsescape-' + Date.now() + '.webm')
      notify(t('Video exported', '视频已导出'))
    } catch (e) {
      notify((e as Error).message)
    } finally {
      setRecording(false)
      session.current = undefined
    }
  }
  return (
    <div className="topactions" ref={group}>
      <button
        className={'vjbtn ' + (auto ? 'active' : '')}
        aria-pressed={auto}
        onClick={() => useStudio.setState({ auto: !auto })}
      >
        <AudioLines />
        {t('Auto VJ', '自动 VJ')}
        <span className={'switch ' + (auto ? 'on' : '')} />
      </button>
      {recording ? (
        <button className="primarybtn" onClick={() => session.current?.stop()}>
          <Square />
          {t('Stop recording', '结束录制')}
        </button>
      ) : (
        <button
          className="primarybtn"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Download />
          {t('Export', '导出')}
          <ChevronDown size={13} />
        </button>
      )}
      {open && (
        <div className="actionmenu panel">
          <button
            onClick={() => {
              setOpen(false)
              void screenshot().catch((e) => notify(e.message))
            }}
          >
            <Camera />
            {t('Snapshot (PNG)', '截图 (PNG)')}
          </button>
          <button
            disabled={!canRecord()}
            onClick={() => {
              setOpen(false)
              setModal('record')
            }}
          >
            <Video />
            {t('Record video', '录制视频')}
          </button>
          <button onClick={() => void share()}>
            <Link2 />
            {t('Copy share link', '复制分享链接')}
          </button>
        </div>
      )}
      {modal === 'record' && (
        <Dialog
          title={t('Record video', '录制视频')}
          close={() => setModal('')}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void start()
            }}
          >
            <label>
              {t('Duration (seconds)', '时长（秒）')}
              <input
                type="number"
                min="1"
                max="600"
                required
                value={seconds}
                onChange={(e) => setSeconds(+e.target.value)}
              />
            </label>
            <label>
              {t('Resolution', '分辨率')}
              <select
                value={height}
                onChange={(e) => setHeight(+e.target.value)}
              >
                {[480, 720, 1080].map((h) => (
                  <option key={h} value={h}>
                    {h}p
                  </option>
                ))}
              </select>
            </label>
            <p className="hint">
              {t(
                'The WebM includes the visual output and source audio.',
                'WebM 将包含画面和音源声音。',
              )}
            </p>
            <button className="primarybtn">
              <Video />
              {t('Start recording', '开始录制')}
            </button>
          </form>
        </Dialog>
      )}
      {modal === 'share' && (
        <Dialog title={t('Share scene', '分享场景')} close={() => setModal('')}>
          <label>
            {t('Share link', '分享链接')}
            <input readOnly value={value} onFocus={(e) => e.target.select()} />
          </label>
        </Dialog>
      )}
    </div>
  )
}
