import { useRef, useState, useEffect, useCallback } from 'react'
import {
  Layers3,
  Keyboard,
  Languages,
  Upload,
  Music2,
  Disc3,
  Activity,
  FolderOpen,
  Check,
  Command,
  X,
  Monitor,
  Headphones,
  Mic,
  PanelTop,
  Plus,
} from 'lucide-react'
import Transport from '../ui/Transport'
import Queue from '../ui/Queue'
import Inspector from '../ui/Inspector'
import Stage from '../ui/Stage'
import Actions from '../ui/Actions'
import SavedPresets from '../ui/SavedPresets'
import PostPanel from '../ui/PostPanel'
import BeatPanel from '../ui/BeatPanel'
import Inputs from '../ui/Inputs'
import Debug from '../ui/Debug'
import Dialog from '../ui/Dialog'
import AccessPanel from '../ui/AccessPanel'
import { useStudioKeys } from './useStudioKeys'
import { audio } from '../audio/player'
import { droppedFiles } from '../audio/sources/files'
import { useText, toggleLanguage } from '../i18n'
import { notify, patchPlayer, usePlayer } from '../store/player'
import { analysis } from '../audio/analysis-link'
export default function App() {
  const input = useRef<HTMLInputElement>(null),
    folder = useRef<HTMLInputElement>(null),
    t = useText(),
    p = usePlayer(),
    [debug, setDebug] = useState(false),
    [help, setHelp] = useState(false),
    [drag, setDrag] = useState(false),
    [page, setPage] = useState('studio'),
    [fps, setFps] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setFps(Math.round(analysis.fps)), 1000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!p.message) return
    const timer = setTimeout(() => patchPlayer({ message: '' }), 6500)
    return () => clearTimeout(timer)
  }, [p.message])
  const toggleDebug = useCallback(() => setDebug((v) => !v), [])
  const { hidden, show } = useStudioKeys(
    p.playing,
    page === 'studio',
    toggleDebug,
    help || debug,
  )
  return (
    <div
      className={'app ' + (hidden ? 'immersive' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (e.dataTransfer.types.includes('Files')) setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDrag(false)
      }}
      onDrop={async (e) => {
        e.preventDefault()
        setDrag(false)
        try {
          await audio.importFiles(await droppedFiles(e.dataTransfer))
        } catch {
          notify(t('Could not open this folder', '无法打开此文件夹'))
        }
      }}
    >
      <header className="topbar">
        <div className="topinner">
          <div className="brand">
            <img src={import.meta.env.BASE_URL + 'pulse.svg'} alt="" />
            Pulsescape
          </div>
          <nav>
            <button
              className={page === 'studio' ? 'selected' : ''}
              onClick={() => setPage('studio')}
            >
              <PanelTop />
              {t('Studio', '工作室')}
            </button>
            <button
              className={page === 'queue' ? 'selected' : ''}
              onClick={() => setPage('queue')}
            >
              <Layers3 />
              {t('Library', '音频库')}
            </button>
          </nav>
          <div className="toptools">
            <span className="ready">
              <i />
              {t('Engine ready', '引擎就绪')}
            </span>
            <button
              title={t('Keyboard shortcuts', '快捷键')}
              onClick={() => setHelp(!help)}
            >
              <Keyboard />
            </button>
            <button
              title={t('Switch language', '切换语言')}
              onClick={toggleLanguage}
            >
              <Languages />
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="pageheading">
          <div>
            <div className="eyebrow">
              <span />
              {t('AUDIO WORKSPACE', '音频工作区')}
            </div>
            <h1>
              {page === 'studio'
                ? t('Visualizer Studio', '可视化工作室')
                : t('Audio Library', '音频库')}
            </h1>
          </div>
          {page === 'studio' && <Actions />}
        </div>
        <div className="workspace" hidden={page !== 'studio'}>
          <div className="leftcol">
            <Stage hidden={hidden} show={show} />
            <Transport />
            <section className="sourcepanel panel">
              <div className="sectiontitle">
                <span className="iconbox">
                  <Headphones />
                </span>
                <h2>{t('Audio source', '音频来源')}</h2>
                <Inputs folder={() => folder.current?.click()} />
              </div>
              <div className="sourcerow">
                <button
                  className="droparea"
                  onClick={() => input.current?.click()}
                >
                  <span className="upload-icon">
                    <Upload />
                  </span>
                  <span>
                    <strong>
                      {t('Drop your audio here', '将音频拖到这里')}
                    </strong>
                    <small>
                      {t('or browse files', '或浏览文件')} <b>↗</b>
                    </small>
                  </span>
                </button>
                <div className="sources">
                  <button onClick={() => void audio.playDemo()}>
                    <Disc3 />
                    {t('Play demo', '试听示例')}
                  </button>
                  <button
                    id="mic-source"
                    onClick={() => void audio.capture('mic')}
                  >
                    <Mic />
                    {t('Microphone', '麦克风')}
                  </button>
                </div>
              </div>
            </section>
          </div>
          <Inspector
            extra={
              <>
                <PostPanel />
                <BeatPanel />
                <AccessPanel />
                <SavedPresets />
              </>
            }
          />
        </div>
        {page === 'queue' && (
          <div className="library">
            <div className="libraryactions">
              <button
                className="outlinebtn"
                onClick={() => input.current?.click()}
              >
                <Plus />
                {t('Add audio', '添加音频')}
              </button>
              <button
                className="outlinebtn"
                onClick={() => folder.current?.click()}
              >
                <FolderOpen />
                {t('Add folder', '添加文件夹')}
              </button>
            </div>
            <Queue />
            <Transport />
          </div>
        )}
        <footer>
          <span>
            <Activity />
            {t('Audio engine', '音频引擎')}
            <i /> {p.playing ? t('Active', '运行中') : t('Standby', '待机')}
          </span>
          <span>
            <Monitor />
            {fps || '—'} FPS <i /> FFT 2048
          </span>
          <button onClick={() => setDebug(!debug)}>
            <Command />
            {t('Diagnostics', '诊断')} <kbd>D</kbd>
          </button>
        </footer>
      </main>
      <input
        ref={input}
        hidden
        type="file"
        accept="audio/*,.flac,.m4a,.webm,.opus"
        multiple
        onChange={(e) => {
          void audio.importFiles(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      <input
        ref={folder}
        {...{ webkitdirectory: '' }}
        hidden
        type="file"
        multiple
        onChange={(e) => {
          void audio.importFiles(Array.from(e.target.files ?? []))
          e.target.value = ''
        }}
      />
      {drag && (
        <div className="dropmask">
          <Music2 />
          {t('Drop to add audio', '松开以添加音频')}
        </div>
      )}
      {debug && <Debug close={() => setDebug(false)} />}
      {help && (
        <Dialog
          title={t('Keyboard shortcuts', '快捷键')}
          close={() => setHelp(false)}
        >
          {[
            ['Space', t('Play / pause', '播放 / 暂停')],
            ['← →', t('Seek 5 seconds', '跳转 5 秒')],
            ['↑ ↓', t('Volume', '音量')],
            ['1–9 / R', t('Select / random effect', '选择 / 随机效果')],
            ['F / H', t('Fullscreen / hide UI', '全屏 / 隐藏界面')],
            ['D', t('Diagnostics', '诊断')],
          ].map(([key, label]) => (
            <p key={key}>
              {label}
              <kbd>{key}</kbd>
            </p>
          ))}
        </Dialog>
      )}
      {p.message && (
        <div role="status" className="toast">
          <Check />
          {p.message}
          <button
            title={t('Dismiss', '关闭')}
            onClick={() => patchPlayer({ message: '' })}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
