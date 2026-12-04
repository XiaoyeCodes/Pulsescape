import { beforeAll, afterAll, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { userEvent } from '@vitest/browser/context'
import App from '../../src/app/App'
import { audio } from '../../src/audio/player'
import { analysis, setSensitivity } from '../../src/audio/analysis-link'
import { sync, tap, scaleTempo } from '../../src/audio/offline'
import { usePlayer, patchPlayer, demoQueue } from '../../src/store/player'
import { selectEffect, studio, useStudio } from '../../src/store/studio'
import { catalog } from '../../src/visuals/core/catalog'
import { output, renderStats } from '../../src/visuals/core/engine'
import { useLanguage } from '../../src/i18n'
import { screenshot, record } from '../../src/utils/export'
import { currentConfig, applyConfig } from '../../src/utils/presets'
import { VJ } from '../../src/visuals/core/vj'
import {
  enqueueFiles,
  droppedFiles,
  addMetadata,
} from '../../src/audio/sources/files'
import '../../src/app/style.css'
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
let root: ReturnType<typeof createRoot>
const button = (name: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === name || b.title === name,
  )
beforeAll(async () => {
  useLanguage.setState({ lang: 'en' })
  const host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  root.render(<App />)
  await vi.waitFor(() => expect(renderStats.livePresets).toBe(1))
})
afterAll(() => {
  audio.reset()
  root.unmount()
})
it('renders all effects, all overlays and deterministic disposal', async () => {
  const original = currentConfig()
  for (const d of catalog) {
    const switches = renderStats.switches
    selectEffect(d.id)
    useStudio.setState({
      post: { bloom: true, chroma: true, grain: true, crt: true, trails: true },
    })
    await vi.waitFor(() =>
      expect(
        renderStats.switches >= switches + (d.id === 'terrain' ? 0 : 1),
      ).toBe(true),
    )
    await pause(60)
    expect(renderStats.fallback).toBe(false)
    expect(renderStats.livePresets).toBe(1)
  }
  useStudio.setState({ reduced: true })
  await pause(60)
  applyConfig(original)
  expect(output!.width).toBeGreaterThan(0)
})
it('plays analyzed demos and records without enabling monitoring', async () => {
  await audio.playDemo()
  expect(usePlayer.getState().playing).toBe(true)
  expect(audio.monitor?.gain.value).toBe(0)
  await vi.waitFor(() => expect(sync.gridReady).toBe(true), { timeout: 10000 })
  await vi.waitFor(() => expect(analysis.display.bpm).toBeGreaterThan(120))
  audio.seek(8)
  await vi.waitFor(() => expect(usePlayer.getState().playing).toBe(true))
  expect(audio.position()).toBeGreaterThan(7.9)
  audio.volume(0.45)
  setSensitivity(1.2)
  tap(1)
  tap(1.5)
  expect(sync.manual).toBe(120)
  scaleTempo(0.5, 128)
  expect(sync.manual).toBe(60)
  const save = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  await screenshot()
  expect(save).toHaveBeenCalled()
  save.mockRestore()
  const rec = await record(1, 480)
  expect((await rec.finished).size).toBeGreaterThan(100)
  audio.pause()
  expect(usePlayer.getState().muted).toBe(true)
})
it('processes real file, URL, queue and failure paths', async () => {
  const blob = await fetch('/tests/fixtures/pulse.mp3').then((r) => r.blob())
  const file = new File([blob], 'track.mp3', { type: 'audio/mpeg' })
  await audio.importFiles([file, new File(['x'], 'bad.txt')])
  expect(usePlayer.getState().playing).toBe(true)
  const track = usePlayer.getState().queue.at(-1)!
  await addMetadata(track)
  expect(usePlayer.getState().queue.at(-1)?.title).toBe('Fixture Pulse')
  audio.remove(track.id)
  const dt = new DataTransfer()
  dt.items.add(file)
  expect((await droppedFiles(dt))[0].name).toBe(file.name)
  await audio.addUrl(location.origin + '/tests/fixtures/pulse.ogg')
  expect(usePlayer.getState().playing).toBe(true)
  audio.pause()
  await audio.addUrl('ftp://example.org')
  expect(usePlayer.getState().message).toContain('HTTP')
  await audio.addUrl(location.origin + '/index.html')
  expect(usePlayer.getState().message).toContain('CORS')
  await audio.importFiles([new File(['invalid'], 'damaged.wav')])
  expect(usePlayer.getState().message).toContain('decoded')
  expect(enqueueFiles([])).toEqual([])
  audio.remove(usePlayer.getState().current!)
  patchPlayer({ queue: [...demoQueue], current: demoQueue[0].id })
})
it('exercises the inspector, library, keyboard, localization and dialogs', async () => {
  for (const name of ['Controls', 'Save preset']) {
    button(name)!.click()
    await pause(60)
  }
  expect(document.querySelector('dialog[open]')).toBeTruthy()
  button('Close')!.click()
  await pause(30)
  const checkboxes = Array.from(
    document.querySelectorAll<HTMLInputElement>(
      '.controlscroll input[type=checkbox]',
    ),
  )
  for (const input of checkboxes) input.click()
  for (const name of ['÷2', '×2', 'Tap tempo', 'Reset tempo'])
    button(name)?.click()
  button('Effects')!.click()
  await pause(50)
  button('Ocean')?.click()
  document
    .querySelector<HTMLButtonElement>('.swatches button:last-child')!
    .click()
  button('Library')!.click()
  await pause(40)
  expect(document.querySelector('.queue-row')).toBeTruthy()
  button('Move down')!.click()
  button('Studio')!.click()
  await pause(40)
  button('Keyboard shortcuts')!.click()
  await pause(50)
  button('Close')!.click()
  button('Switch language')!.click()
  await pause(40)
  expect(document.documentElement.textContent).toContain('可视化工作室')
  button('切换语言')!.click()
  await pause(40)
  button('Export')!.click()
  await pause(40)
  button('Record video')!.click()
  await pause(40)
  button('Close')!.click()
  button('More inputs')!.click()
  await pause(40)
  button('Audio URL')!.click()
  await pause(40)
  button('Cancel')!.click()
  for (const key of [
    'd',
    'd',
    'h',
    'h',
    '4',
    'r',
    'ArrowUp',
    'ArrowDown',
    'ArrowRight',
    'ArrowLeft',
  ]) {
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { bubbles: true, key }),
    )
    await pause(20)
  }
})
it('switches automatic scenes by musical time or section energy', () => {
  const vj = new VJ()
  patchPlayer({ playing: true })
  useStudio.setState({ auto: true, bars: 1 })
  analysis.display.time = 1
  analysis.display.barPhase = 0.9
  analysis.display.bpmConfidence = 0.8
  vj.frame(100)
  analysis.display.time = 3
  analysis.display.barPhase = 0.1
  const before = studio().effect
  vj.frame(3100)
  expect(studio().effect).not.toBe(before)
  analysis.display.rms = 0.7
  vj.frame(10100)
  useStudio.setState({ auto: false })
  vj.frame(10500)
  patchPlayer({ playing: false })
})

it('edits scene parameters and round trips a named JSON preset through the inspector', async () => {
  selectEffect('terrain')
  button('Controls')!.click()
  await pause(50)
  const sliders = Array.from(
    document.querySelectorAll<HTMLInputElement>(
      '.controlscroll input[type=range]',
    ),
  )
  for (const slider of sliders) {
    const next = String(
      Math.min(+slider.max, +slider.value + (+slider.step || 1)),
    )
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(slider, next)
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const tint = document.querySelector<HTMLInputElement>('input[type=color]')!
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )!.set!.call(tint, '#3c5b83')
  tint.dispatchEvent(new Event('input', { bubbles: true }))
  await vi.waitFor(() => expect(studio().values.tint).toBe(0x3c5b83))
  button('Save preset')!.click()
  await pause(50)
  await userEvent.fill(document.querySelector('dialog input')!, 'Night desk')
  button('Save')!.click()
  await pause(50)
  button('Night desk')!.click()
  expect(studio().effect).toBe('terrain')
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  button('Export JSON')!.click()
  expect(click).toHaveBeenCalled()
  click.mockRestore()
  const file = document.querySelector<HTMLInputElement>(
    'input[accept=".json,application/json"]',
  )!
  const upload = (f: File) => {
    const dt = new DataTransfer()
    dt.items.add(f)
    file.files = dt.files
    file.dispatchEvent(new Event('change', { bubbles: true }))
  }
  upload(
    new File(
      [JSON.stringify({ name: 'Imported', scene: currentConfig() })],
      'scene.json',
      { type: 'application/json' },
    ),
  )
  await vi.waitFor(() => expect(button('Imported')).toBeTruthy())
  button('Delete preset')!.click()
  upload(new File(['{}'], 'broken.json', { type: 'application/json' }))
  await vi.waitFor(() =>
    expect(usePlayer.getState().message).toContain('Cannot import'),
  )
  button('Dismiss')?.click()
  button('Effects')!.click()
  await pause(20)
  const filter = document.querySelector<HTMLSelectElement>(
    'select[aria-label="Filter effects"]',
  )!
  await userEvent.selectOptions(filter, 'canvas2d')
  expect(document.querySelectorAll('.preset').length).toBe(4)
  document.querySelector<HTMLButtonElement>('.preset')!.click()
  await userEvent.selectOptions(filter, 'all')
})

it('drives transport controls, reorders files and releases capture tracks', async () => {
  audio.reset()
  audio.volume(0)
  patchPlayer({ current: demoQueue[0].id, queue: [...demoQueue], muted: true })
  button('Unmute')!.click()
  await pause(20)
  button('Mute')!.click()
  expect(audio.monitor?.gain.value).toBe(0)
  button('Shuffle')!.click()
  button('Repeat · off')?.click()
  button('Play')!.click()
  await vi.waitFor(() => expect(usePlayer.getState().playing).toBe(true))
  button('Next track')!.click()
  await vi.waitFor(() => expect(usePlayer.getState().playing).toBe(true))
  button('Previous track')!.click()
  await vi.waitFor(() => expect(usePlayer.getState().playing).toBe(true))
  button('Pause')!.click()
  button('Library')!.click()
  await pause(30)
  const rows = document.querySelectorAll('.queue-row'),
    id = usePlayer.getState().queue[0].id,
    dt = new DataTransfer()
  rows[0].dispatchEvent(
    new DragEvent('dragstart', { dataTransfer: dt, bubbles: true }),
  )
  rows[2].dispatchEvent(
    new DragEvent('dragover', {
      dataTransfer: dt,
      bubbles: true,
      cancelable: true,
    }),
  )
  rows[2].dispatchEvent(
    new DragEvent('drop', {
      dataTransfer: dt,
      bubbles: true,
      cancelable: true,
    }),
  )
  expect(usePlayer.getState().queue[2].id).toBe(id)
  document.querySelector<HTMLButtonElement>('.q-track')!.click()
  await vi.waitFor(() => expect(usePlayer.getState().playing).toBe(true))
  document
    .querySelector<HTMLButtonElement>('.queue-row button[title^=Remove]')!
    .click()
  button('Studio')!.click()
  await pause(30)
  const ctx = await audio.activate(),
    sink = ctx.createMediaStreamDestination()
  const stub = vi
    .spyOn(navigator.mediaDevices, 'getDisplayMedia')
    .mockResolvedValue(sink.stream)
  button('More inputs')!.click()
  await pause(20)
  button('Tab / system audio')!.click()
  await vi.waitFor(() => expect(usePlayer.getState().live).toBe('system'))
  audio.pause()
  expect(sink.stream.getAudioTracks()[0].readyState).toBe('ended')
  stub.mockResolvedValueOnce(new MediaStream())
  await audio.capture('system')
  expect(usePlayer.getState().message).toContain('no audio track')
  stub.mockRestore()
  const mic = vi
    .spyOn(navigator.mediaDevices, 'getUserMedia')
    .mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))
  button('Microphone')!.click()
  await vi.waitFor(() =>
    expect(usePlayer.getState().message).toContain('permission'),
  )
  mic.mockRestore()
})

it('reads all batches of a dropped directory and preserves metadata', async () => {
  const blob = await fetch('/tests/fixtures/pulse.flac').then((r) => r.blob())
  const file = new File([blob], 'nested.flac', { type: 'audio/flac' })
  const child = { isFile: true, file: (done: (f: File) => void) => done(file) }
  const batches = [[child], [child], []]
  const folder = {
    isFile: false,
    createReader: () => ({
      readEntries: (done: (entries: unknown[]) => void) =>
        done(batches.shift()!),
    }),
  }
  const dt = {
    items: [{ webkitGetAsEntry: () => folder }],
    files: [],
  } as unknown as DataTransfer
  expect(await droppedFiles(dt)).toEqual([file, file])
  const picker = document.querySelector<HTMLInputElement>(
    'input[webkitdirectory]',
  )!
  const data = new DataTransfer()
  data.items.add(file)
  picker.files = data.files
  picker.dispatchEvent(new Event('change', { bubbles: true }))
  await vi.waitFor(() =>
    expect(usePlayer.getState().queue.at(-1)?.title).toBe('Fixture Pulse'),
  )
  audio.reset()
})
