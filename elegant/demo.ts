import GUI from 'three/addons/libs/lil-gui.module.min.js'
import { createElegantEffect } from '../src/visuals/elegant/module'
import { definitions, type ElegantId } from '../src/visuals/elegant/spec'
import { createAudioAnalyser, silentFrame } from '../src/visuals/elegant/audio'
import type { EffectModule } from '../src/visuals/elegant/types'
import { lessons } from './lessons'
import './style.css'
export function mountLesson(stage: number, standalone = false) {
  const base = standalone ? './' : '../',
    root = document.querySelector<HTMLElement>('main')!,
    lesson = lessons[stage - 1],
    query = new URLSearchParams(location.search)
  let id: ElegantId =
    definitions.find((d) => d.id === query.get('effect'))?.id ?? 'liquid'
  root.innerHTML = `<header><a href="${base}../index.html">Pulsescape</a><span>Three.js 材质工作室</span></header>
 <section class="heading"><div><p>优雅系列</p><h1>${standalone ? '三维音乐可视化' : lesson.title}</h1></div><a href="${base}index.html">独立演示</a></section>
 <div class="layout"><section><div class="frame"><div class="surface"></div><span class="badge">Pulsescape</span><h2></h2></div>
 <div class="tools"><label>选择效果 <select id="effect"></select></label><button id="reset">复位视角</button></div>
 <small>左拖旋转 · 滚轮缩放 · 右拖平移 · 双击复位。触屏可双指缩放和平移。</small></section>
 <aside><h3>场景参数</h3><div id="params"></div><label class="colour">主色 <input type="color" id="mainColor" value="#ff7a3d"></label><label class="colour">点缀色 <input type="color" id="accentColor" value="#98a9b2"></label>
 <section id="sound"><h3>静音音频输入</h3><label class="file">选择或拖入音频<input id="file" type="file" accept="audio/*"></label><button id="mic">麦克风</button> <button id="stop">停止输入</button><p role="status">待机</p></section></aside></div>
 <section class="course"><h3>五阶段实验</h3><nav></nav><article><h2>${lesson.title}</h2><p>${lesson.principle}</p><ol>${lesson.experiments.map((x) => '<li>' + x + '</li>').join('')}</ol><p><strong>常见错误</strong>　${lesson.mistake}</p></article></section>`
  const el = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const surface = el<HTMLElement>('.surface'),
    picker = el<HTMLSelectElement>('#effect'),
    status = el('[role=status]')
  let effect: EffectModule | undefined,
    gui: GUI | undefined,
    context: AudioContext | undefined,
    input: AudioBufferSourceNode | MediaStreamAudioSourceNode | undefined,
    stream: MediaStream | undefined,
    analyser: ReturnType<typeof createAudioAnalyser> | undefined,
    ticket = 0
  let last = 0,
    time = 0,
    raf = 0
  const neutral = silentFrame(),
    palette = () => [
      el<HTMLInputElement>('#mainColor').value,
      el<HTMLInputElement>('#accentColor').value,
    ]
  for (const d of definitions) picker.add(new Option(d.zh, d.id))
  picker.value = id
  const links = () => {
    el('nav').innerHTML = lessons
      .map(
        (s, i) =>
          `<a ${!standalone && stage === i + 1 ? 'aria-current="page"' : ''} href="${base}stage-${i + 1}/index.html?effect=${id}">${i + 1} · ${s.title}</a>`,
      )
      .join('')
  }
  function select() {
    effect?.dispose()
    gui?.destroy()
    id = picker.value as ElegantId
    const def = definitions.find((d) => d.id === id)!
    el('.frame h2').textContent = def.zh
    effect = createElegantEffect(id, { stage })
    effect.init(surface, { palette: palette(), params: {} })
    time = 0
    last = 0
    gui = new GUI({ container: el('#params'), title: '调节参数' })
    const model: Record<string, number> = {}
    if (stage >= 2)
      for (const p of effect.getParamSchema()) {
        model[p.key] = p.default
        gui
          .add(model, p.key, p.min, p.max, p.step)
          .name(p.label)
          .onChange((v: number) => effect?.setParams({ [p.key]: v }))
      }
    if (stage === 5)
      gui
        .add({ bloom: true }, 'bloom')
        .name('高光辉光')
        .onChange((b: boolean) => effect?.setParams({ bloom: Number(b) }))
    if (stage === 1) gui.hide()
    links()
    history.replaceState(null, '', location.pathname + '?effect=' + id)
  }
  function stop() {
    ticket++
    if (input instanceof AudioBufferSourceNode) {
      input.onended = null
      input.stop()
    }
    analyser?.dispose()
    input?.disconnect()
    stream?.getTracks().forEach((t) => t.stop())
    input = undefined
    analyser = undefined
    stream = undefined
    status.textContent = '待机'
  }
  async function listen(file?: File) {
    stop()
    const token = ticket
    try {
      context ??= new AudioContext()
      await context.resume()
      if (token !== ticket) return
      if (file) {
        const data = await context.decodeAudioData(await file.arrayBuffer())
        if (ticket !== token) return
        const src = context.createBufferSource()
        src.buffer = data
        src.loop = true
        analyser = createAudioAnalyser(src)
        input = src
        src.start()
        status.textContent = '正在分析 · ' + file.name
      } else {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true })
        if (ticket !== token) {
          mic.getTracks().forEach((t) => t.stop())
          return
        }
        stream = mic
        input = context.createMediaStreamSource(mic)
        analyser = createAudioAnalyser(input)
        status.textContent = '正在分析麦克风 · 监听静音'
      }
    } catch {
      if (token === ticket) {
        stop()
        status.textContent = file
          ? '无法解码所选音频'
          : '无法访问麦克风，请检查浏览器权限'
      }
    }
  }
  const resize = new ResizeObserver(() =>
    effect?.resize(surface.clientWidth, surface.clientHeight),
  )
  resize.observe(surface)
  function frame(now: number) {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    time += dt
    effect?.update(dt, time, analyser?.read(dt) ?? neutral)
    raf = requestAnimationFrame(frame)
  }
  function visibility() {
    cancelAnimationFrame(raf)
    last = 0
    if (!document.hidden) raf = requestAnimationFrame(frame)
  }
  function drop(e: DragEvent) {
    e.preventDefault()
    const f = e.dataTransfer?.files[0]
    if (f && stage >= 4) void listen(f)
  }
  picker.onchange = select
  el('#reset').onclick = () => effect?.resetView()
  for (const k of ['#mainColor', '#accentColor'])
    el(k).oninput = () => effect?.setPalette(palette())
  el('#sound').hidden = stage < 4
  el<HTMLInputElement>('#file').onchange = (e) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (file) void listen(file)
  }
  el('#mic').onclick = () => void listen()
  el('#stop').onclick = stop
  root.ondragover = (e) => e.preventDefault()
  root.ondrop = drop
  try {
    select()
    visibility()
  } catch {
    el('.frame h2').textContent = '当前设备无法初始化 WebGL 2'
    effect?.dispose()
  }
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', visibility)
      resize.disconnect()
      stop()
      void context?.close()
      effect?.dispose()
      gui?.destroy()
    },
    { once: true },
  )
}
