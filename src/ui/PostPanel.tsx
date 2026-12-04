import { useText } from '../i18n'
import { useStudio, type Post } from '../store/studio'
export default function PostPanel() {
  const s = useStudio(),
    t = useText()
  return (
    <fieldset className="options">
      <legend>{t('Post-processing', '后处理')}</legend>
      {(
        [
          ['bloom', 'Bloom', '辉光'],
          ['chroma', 'Chromatic aberration', '色差'],
          ['grain', 'Film grain', '胶片颗粒'],
          ['crt', 'CRT scanlines', '扫描线'],
          ['trails', 'Motion trails', '拖影'],
        ] as const
      )
        .filter(([id]) => s.engine !== 'elegant' || id === 'bloom')
        .map(([id, en, zh]) => (
          <label key={id}>
            {t(en, zh)}
            <input
              type="checkbox"
              checked={s.post[id]}
              onChange={(e) =>
                useStudio.setState({
                  post: { ...s.post, [id as Post]: e.target.checked },
                })
              }
            />
          </label>
        ))}
    </fieldset>
  )
}
