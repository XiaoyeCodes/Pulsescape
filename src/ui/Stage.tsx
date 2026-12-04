import { useEffect, useRef, useState } from 'react'
import { Maximize, AudioWaveform, PanelTop } from 'lucide-react'
import { VisualEngine } from '../visuals/core/engine'
import { selectEffect, useStudio } from '../store/studio'
import { catalog, descriptor } from '../visuals/core/catalog'
import { useText } from '../i18n'
export default function Stage({
  hidden,
  show,
}: {
  hidden: boolean
  show: () => void
}) {
  const touch = useRef<[number, number]>([0, 0])
  const [fallback, setFallback] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null),
    effect = useStudio((s) => s.effect),
    engine = useStudio((s) => s.engine),
    p = descriptor(effect),
    t = useText()
  useEffect(() => {
    const engine = new VisualEngine(canvas.current!, setFallback)
    return () => engine.dispose()
  }, [])
  return (
    <div
      className={'stage' + (engine === 'elegant' ? ' elegant-stage' : '')}
      onTouchStart={(e) => {
        touch.current = [e.touches[0].clientX, e.touches[0].clientY]
      }}
      onTouchEnd={(e) => {
        if (engine === 'elegant') return
        const x = e.changedTouches[0].clientX - touch.current[0],
          y = e.changedTouches[0].clientY - touch.current[1]
        if (Math.abs(x) > 48 && Math.abs(x) > Math.abs(y) * 1.5) {
          const i = catalog.indexOf(p)
          selectEffect(
            catalog[(i + (x < 0 ? 1 : -1) + catalog.length) % catalog.length]
              .id,
          )
        }
      }}
    >
      <canvas
        ref={canvas}
        aria-label={t('Audio visualization', '音频可视化')}
      />
      {hidden && (
        <button
          className="reveal"
          title={t('Show controls', '显示控件')}
          onClick={show}
        >
          <PanelTop />
        </button>
      )}
      <div className="stage-top">
        <span className="livechip">
          <i />
          {t('Live preview', '实时预览')}
        </span>
        <span className="enginechip">
          {fallback
            ? t('Canvas 2D fallback', 'Canvas 2D 降级')
            : engine !== 'native' || p.id === 'sphere'
              ? 'Three.js'
              : p.renderer === 'webgl'
                ? 'WebGL 2'
                : 'Canvas 2D'}
        </span>
      </div>
      <div className="stage-bottom">
        <div>
          <small>
            <AudioWaveform />
            {t('ACTIVE EFFECT', '当前效果')}
          </small>
          <strong>{t(p.name, p.zh)}</strong>
          {engine === 'elegant' && (
            <span className="orbit-hint">
              {t(
                'Drag to orbit · Scroll to zoom · Double-click to reset',
                '拖拽旋转 · 滚轮缩放 · 双击复位',
              )}
            </span>
          )}
        </div>
        <button
          title={t('Fullscreen preview', '全屏预览')}
          onClick={() => {
            const el = canvas.current?.parentElement
            if (document.fullscreenElement) void document.exitFullscreen()
            else void el?.requestFullscreen().catch(() => {})
          }}
        >
          <Maximize size={16} />
        </button>
      </div>
    </div>
  )
}
