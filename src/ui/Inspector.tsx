import { useState } from 'react'
import { LayoutGrid, SlidersHorizontal, Check, Palette } from 'lucide-react'
import { catalog, descriptor } from '../visuals/core/catalog'
import { palettes, getPalette } from '../visuals/palettes'
import { useStudio, selectEffect } from '../store/studio'
import { useText } from '../i18n'
export function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <label className="range">
      <span>
        {label}
        <output>{Number(value.toFixed(2))}</output>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(+e.target.value)}
      />
    </label>
  )
}
export default function Inspector({ extra }: { extra?: React.ReactNode }) {
  const s = useStudio(),
    t = useText(),
    [tab, setTab] = useState('gallery'),
    [filter, setFilter] = useState('all')
  return (
    <aside className="inspector panel">
      <div className="racktabs">
        <button
          className={tab === 'gallery' ? 'selected' : ''}
          onClick={() => setTab('gallery')}
        >
          <LayoutGrid />
          {t('Effects', '效果')}
        </button>
        <button
          className={tab === 'controls' ? 'selected' : ''}
          onClick={() => setTab('controls')}
        >
          <SlidersHorizontal />
          {t('Controls', '参数')}
        </button>
      </div>
      {tab === 'gallery' ? (
        <>
          <div className="rackheading">
            <h2>{t('Effect library', '效果库')}</h2>
            <span className="count">
              {String(catalog.length).padStart(2, '0')}
            </span>
            <select
              aria-label={t('Filter effects', '筛选效果')}
              value={s.engine === 'three' ? 'three' : filter}
              onChange={(e) => {
                const value = e.target.value
                setFilter(value === 'three' ? 'all' : value)
                useStudio.setState({
                  engine: value === 'three' ? 'three' : 'native',
                })
              }}
            >
              <option value="all">{t('All engines', '全部引擎')}</option>
              <option value="three">Three.js</option>
              <option value="canvas2d">Canvas 2D</option>
              <option value="webgl">WebGL</option>
            </select>
          </div>
          <div className="gallery">
            {catalog
              .filter(
                (p) =>
                  s.engine === 'three' ||
                  filter === 'all' ||
                  p.renderer === filter,
              )
              .map((p) => (
                <button
                  key={p.id}
                  aria-pressed={p.id === s.effect}
                  className={'preset ' + (p.id === s.effect ? 'chosen' : '')}
                  onClick={() => selectEffect(p.id)}
                >
                  <img
                    className="thumb"
                    alt=""
                    src={
                      import.meta.env.BASE_URL +
                      (s.engine === 'three' ? 'art/three/' : 'art/') +
                      p.id +
                      '.webp'
                    }
                  />
                  {s.effect === p.id && (
                    <span className="check">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                  <span className="pname">{t(p.name, p.zh)}</span>
                </button>
              ))}
          </div>
        </>
      ) : (
        <div className="controlscroll">
          <h2>{t(descriptor(s.effect).name, descriptor(s.effect).zh)}</h2>
          {descriptor(s.effect).params.map((p) =>
            p.kind === 'color' ? (
              <label className="colorcontrol" key={p.key}>
                {t(p.name, p.zh)}
                <input
                  type="color"
                  value={
                    s.values.tint < 0
                      ? getPalette(s.palette).colors[0]
                      : '#' +
                        Math.round(s.values.tint).toString(16).padStart(6, '0')
                  }
                  onChange={(e) =>
                    useStudio.setState({
                      values: {
                        ...s.values,
                        tint: parseInt(e.target.value.slice(1), 16),
                      },
                    })
                  }
                />
              </label>
            ) : (
              <Range
                key={p.key}
                label={t(p.name, p.zh)}
                value={s.values[p.key]}
                min={p.min}
                max={p.max}
                step={p.step}
                onChange={(v) =>
                  useStudio.setState({ values: { ...s.values, [p.key]: v } })
                }
              />
            ),
          )}
          {extra}
        </div>
      )}
      <div className="palettes">
        <div className="rackheading">
          <Palette />
          <h2>{t('Color palette', '调色板')}</h2>
          <span className="palname">
            {t(getPalette(s.palette).name, getPalette(s.palette).zh)}
          </span>
        </div>
        <div className="swatches">
          {palettes.map((p) => (
            <button
              key={p.id}
              style={{
                background:
                  'linear-gradient(135deg,' + p.colors.join(',') + ')',
              }}
              title={t(p.name, p.zh)}
              aria-pressed={s.palette === p.id}
              className={s.palette === p.id ? 'chosen' : ''}
              onClick={() =>
                useStudio.setState({
                  palette: p.id,
                  values: { ...s.values, tint: -1 },
                })
              }
            >
              {s.palette === p.id && <Check size={13} />}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
