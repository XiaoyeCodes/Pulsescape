import { useEffect, useState } from 'react'
import { Timer, RotateCcw } from 'lucide-react'
import { analysis, setSensitivity } from '../audio/analysis-link'
import { sync, tap, scaleTempo } from '../audio/offline'
import { bandNames } from '../audio/analysis/features'
import { Range } from './Inspector'
import { useText } from '../i18n'
export default function BeatPanel() {
  const t = useText(),
    [, tick] = useState(0)
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 200)
    return () => clearInterval(i)
  }, [])
  return (
    <fieldset className="beat-settings">
      <legend>{t('Beat settings', '节拍设置')}</legend>
      <div className="tempo-read">
        <Timer size={14} /> {analysis.display.bpm.toFixed(1)} BPM{' '}
        <small>
          {sync.source === 'grid'
            ? t('Offline grid', '离线网格')
            : sync.source === 'manual'
              ? t('Manual', '手动')
              : t('Live', '实时')}
        </small>
      </div>
      <div className="minirow">
        <button onClick={() => tap()}>{t('Tap tempo', '敲击测速')}</button>
        <button onClick={() => scaleTempo(0.5, analysis.display.bpm)}>
          ÷2
        </button>
        <button onClick={() => scaleTempo(2, analysis.display.bpm)}>×2</button>
        <button
          title={t('Reset tempo', '重置速度')}
          onClick={() => {
            sync.manual = 0
          }}
        >
          <RotateCcw />
        </button>
      </div>
      <Range
        label={t('Beat offset (ms)', '节拍偏移（毫秒）')}
        min={-50}
        max={50}
        step={1}
        value={sync.offset}
        onChange={(v) => {
          sync.offset = v
          tick((n) => n + 1)
        }}
      />
      <Range
        label={t('Sensitivity', '灵敏度')}
        min={0.3}
        max={2.5}
        step={0.05}
        value={analysis.sensitivity}
        onChange={(v) => {
          setSensitivity(v)
          tick((n) => n + 1)
        }}
      />
      <details>
        <summary>{t('Band gain', '分频段增益')}</summary>
        {bandNames.map((k, i) => (
          <Range
            key={k}
            label={t(
              ['Sub', 'Bass', 'Low mid', 'Mid', 'High mid', 'Treble'][i],
              ['超低频', '低频', '中低频', '中频', '中高频', '高频'][i],
            )}
            min={0}
            max={3}
            step={0.1}
            value={analysis.gains[k]}
            onChange={(v) => {
              analysis.gains[k] = v
              tick((n) => n + 1)
            }}
          />
        ))}
      </details>
    </fieldset>
  )
}
