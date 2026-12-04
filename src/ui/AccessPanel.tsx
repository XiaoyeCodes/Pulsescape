import { useText } from '../i18n'
import { useStudio } from '../store/studio'
import { Range } from './Inspector'
export default function AccessPanel() {
  const t = useText(),
    s = useStudio()
  return (
    <fieldset className="options">
      <legend>{t('Playback display', '显示设置')}</legend>
      <Range
        label={t('Auto VJ interval (bars)', '自动 VJ 间隔（小节）')}
        min={1}
        max={32}
        step={1}
        value={s.bars}
        onChange={(bars) => useStudio.setState({ bars })}
      />
      <label>
        {t('Reduce flashing', '减少闪烁')}
        <input
          type="checkbox"
          checked={s.reduced}
          onChange={(e) => useStudio.setState({ reduced: e.target.checked })}
        />
      </label>
    </fieldset>
  )
}
