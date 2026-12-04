import { useRef, useState } from 'react'
import { BookmarkPlus, Upload, Download, Trash2 } from 'lucide-react'
import {
  applyConfig,
  currentConfig,
  savePreset,
  savedPresets,
  deletePreset,
  parseSaved,
} from '../utils/presets'
import { notify } from '../store/player'
import { download } from '../utils/export'
import { useText } from '../i18n'
import Dialog from './Dialog'
export default function SavedPresets() {
  const t = useText(),
    [items, setItems] = useState(savedPresets),
    [name, setName] = useState(''),
    [open, setOpen] = useState(false),
    file = useRef<HTMLInputElement>(null)
  return (
    <fieldset className="options">
      <legend>{t('Saved presets', '用户预设')}</legend>
      <div className="minirow">
        <button
          onClick={() => {
            setName('')
            setOpen(true)
          }}
        >
          <BookmarkPlus />
          {t('Save preset', '保存预设')}
        </button>
        <button onClick={() => file.current?.click()}>
          <Upload />
          {t('Import JSON', '导入 JSON')}
        </button>
      </div>
      {items.map((item) => (
        <div className="savedrow" key={item.name}>
          <button onClick={() => applyConfig(item.scene)}>{item.name}</button>
          <button
            title={t('Export JSON', '导出 JSON')}
            onClick={() =>
              download(
                new Blob([JSON.stringify(item, null, 2)], {
                  type: 'application/json',
                }),
                'Pulsescape-preset.json',
              )
            }
          >
            <Download />
          </button>
          <button
            title={t('Delete preset', '删除预设')}
            onClick={() => {
              deletePreset(item.name)
              setItems(savedPresets())
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <input
        type="file"
        accept=".json,application/json"
        hidden
        ref={file}
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            if (f.size > 64000) throw Error()
            const item = parseSaved(JSON.parse(await f.text()))
            savePreset(item)
            applyConfig(item.scene)
            setItems(savedPresets())
            notify(t('Preset imported', '预设已导入'))
          } catch {
            notify(
              t('Cannot import this preset JSON.', '无法导入此预设 JSON。'),
            )
          }
        }}
      />
      {open && (
        <Dialog
          title={t('Save preset', '保存预设')}
          close={() => setOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              try {
                savePreset({ name, scene: currentConfig() })
                setItems(savedPresets())
                setOpen(false)
              } catch {
                notify(t('Could not save this preset.', '无法保存预设。'))
              }
            }}
          >
            <label>
              {t('Preset name', '预设名称')}
              <input
                autoFocus
                required
                maxLength={64}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="primarybtn">{t('Save', '保存')}</button>
          </form>
        </Dialog>
      )}
    </fieldset>
  )
}
