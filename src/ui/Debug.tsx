import { useState, useEffect } from 'react'
import { X } from 'lucide-react'
import { analysis } from '../audio/analysis-link'
import { bandNames } from '../audio/analysis/features'
import { useText } from '../i18n'
import { useStudio } from '../store/studio'
export default function Debug({ close }: { close: () => void }) {
  const [, tick] = useState(0),
    t = useText()
  useEffect(() => {
    const i = setInterval(() => tick((x) => x + 1), 100)
    return () => clearInterval(i)
  }, [])
  const f = analysis.display
  const reduced = useStudio((s) => s.reduced)
  return (
    <aside className="debug" aria-label={t('Diagnostics', '调试面板')}>
      <h3>
        {t('Signal monitor', '信号监视器')}
        <button onClick={close} title={t('Close', '关闭')}>
          <X />
        </button>
      </h3>
      <div>{analysis.mode}</div>
      <div>
        {f.bpm.toFixed(1)} BPM · {Math.round(f.bpmConfidence * 100)}%{' '}
        <span
          className={
            'beatlight ' +
            (!reduced && f.beatPhase < 0.18 && f.bpmConfidence > 0.1
              ? 'on'
              : '')
          }
        />
      </div>
      <div>
        {analysis.fps.toFixed(1)} FPS · {analysis.frameMs.toFixed(2)} ms
      </div>
      {bandNames.map((k, i) => (
        <label key={k}>
          {t(k, ['超低频', '低频', '中低频', '中频', '中高频', '高频'][i])}
          <meter min="0" max="1" value={f.bands[k]} />
        </label>
      ))}
    </aside>
  )
}
