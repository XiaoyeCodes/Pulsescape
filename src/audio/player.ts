import {
  player,
  patchPlayer,
  selected,
  demoQueue,
  nextId,
  updateTrack,
  notify,
  type Track,
} from '../store/player'
import { addMetadata, enqueueFiles } from './sources/files'
import { waveformPeaks } from './sources/synth'
import { tr } from '../i18n'
export class AudioPlayer {
  ctx?: AudioContext
  input?: GainNode
  monitor?: GainNode
  recording?: MediaStreamAudioDestinationNode
  buffer?: AudioBuffer
  protected source?: AudioBufferSourceNode
  protected generation = 0
  private offset = 0
  private started = 0
  protected loaded = ''
  private synth?: Worker
  private cancelSynth?: () => void
  private liveStream?: MediaStream
  private liveNode?: MediaStreamAudioSourceNode
  private fetcher?: AbortController
  onBuffer?: (buffer: AudioBuffer, id: string) => void
  onContext?: (ctx: AudioContext, input: GainNode) => void
  onNewTrack?: () => void
  async activate() {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' })
      this.input = this.ctx.createGain()
      this.monitor = this.ctx.createGain()
      this.monitor.gain.value = 0
      this.recording = this.ctx.createMediaStreamDestination()
      this.input.connect(this.monitor)
      this.monitor.connect(this.ctx.destination)
      this.input.connect(this.recording)
      this.onContext?.(this.ctx, this.input)
    }
    this.syncVolume()
    await this.ctx.resume()
    return this.ctx
  }
  syncVolume() {
    if (this.monitor && this.ctx)
      this.monitor.gain.setTargetAtTime(
        player().muted || player().live ? 0 : player().volume,
        this.ctx.currentTime,
        0.015,
      )
  }
  volume(v: number) {
    patchPlayer({ volume: Math.max(0, Math.min(1, v)) })
    this.syncVolume()
  }
  mute() {
    patchPlayer({ muted: !player().muted })
    this.syncVolume()
  }
  position() {
    return Math.min(
      this.buffer?.duration ?? Infinity,
      this.offset +
        (player().playing && this.ctx
          ? this.ctx.currentTime - this.started
          : 0),
    )
  }
  protected detach() {
    if (this.source) {
      this.source.onended = null
      this.source.stop()
      this.source.disconnect()
      this.source = undefined
    }
  }
  pause() {
    this.offset = player().live ? 0 : this.position()
    this.generation++
    this.detach()
    this.cancelSynth?.()
    this.fetcher?.abort()
    this.liveNode?.disconnect()
    this.liveNode = undefined
    this.liveStream?.getTracks().forEach((track) => {
      track.onended = null
      track.stop()
    })
    this.liveStream = undefined
    patchPlayer({ playing: false, loading: false, live: '' })
  }
  reset() {
    this.pause()
    this.offset = 0
    this.loaded = ''
    this.buffer = undefined
    this.onNewTrack?.()
  }
  private async demo(index: number, ctx: AudioContext, id: string) {
    const worker = new Worker(
      new URL('./sources/synth.worker.ts', import.meta.url),
      { type: 'module' },
    )
    this.synth = worker
    try {
      const { data, peaks } = await new Promise<{
        data: Float32Array
        peaks: number[]
      }>((resolve, reject) => {
        this.cancelSynth = () =>
          reject(new DOMException('Cancelled', 'AbortError'))
        worker.onmessage = (e) => resolve(e.data)
        worker.onerror = () => reject(new Error('Synthesis failed'))
        worker.postMessage(index)
      })
      const b = ctx.createBuffer(1, data.length, 24000)
      b.getChannelData(0).set(data)
      updateTrack(id, { peaks })
      return b
    } finally {
      worker.terminate()
      if (this.synth === worker) {
        this.synth = undefined
        this.cancelSynth = undefined
      }
    }
  }
  protected async decode(t: Track, ctx: AudioContext) {
    if (t.kind === 'demo') return this.demo(t.demo!, ctx, t.id)
    if (t.file) {
      const b = await ctx.decodeAudioData(await t.file.arrayBuffer())
      updateTrack(t.id, { peaks: waveformPeaks(b.getChannelData(0)) })
      return b
    }
    if (t.url) {
      this.fetcher = new AbortController()
      try {
        const r = await fetch(t.url, {
          mode: 'cors',
          credentials: 'omit',
          signal: this.fetcher.signal,
        })
        if (!r.ok) throw Error()
        const blob = await r.blob()
        void addMetadata(t, blob)
        const b = await ctx.decodeAudioData(await blob.arrayBuffer())
        updateTrack(t.id, { peaks: waveformPeaks(b.getChannelData(0)) })
        return b
      } catch {
        throw Error(
          tr(
            'Cannot load this URL. Check the audio format and the server’s CORS permissions.',
            '无法加载直链，请检查音频格式和服务器的跨域权限。',
          ),
        )
      }
    }
    throw new Error(tr('Audio source unavailable', '音频源不可用'))
  }
  async play(id = player().current) {
    const t = player().queue.find((t) => t.id === id)
    if (!t) return
    const pendingOffset =
      !this.loaded && player().current === id && !player().live
        ? this.offset
        : 0
    if (this.loaded !== id) {
      this.reset()
      this.offset = pendingOffset
    } else this.pause()
    const run = ++this.generation
    patchPlayer({ current: id, loading: true, live: '' })
    try {
      const ctx = await this.activate()
      if (run !== this.generation) return
      if (!this.buffer) {
        const b = await this.decode(t, ctx)
        if (run !== this.generation) return
        this.buffer = b
        this.loaded = t.id
        updateTrack(t.id, { duration: b.duration })
        this.onBuffer?.(b, t.id)
      }
      if (this.offset >= this.buffer.duration - 0.02) this.offset = 0
      this.source = ctx.createBufferSource()
      this.source.buffer = this.buffer
      this.source.connect(this.input!)
      this.source.onended = () => {
        this.detach()
        this.offset = 0
        patchPlayer({ playing: false })
        const next = nextId(1, true)
        if (next) void this.play(next)
      }
      this.started = ctx.currentTime
      this.source.start(0, this.offset)
      patchPlayer({ playing: true, loading: false })
    } catch (e) {
      if (run === this.generation) {
        patchPlayer({ playing: false, loading: false })
        notify(
          t.kind === 'url' && e instanceof Error
            ? e.message
            : tr(
                'This audio file could not be decoded. Try another file or format.',
                '无法解码此音频，请更换文件或格式。',
              ),
        )
      }
    }
  }
  toggle() {
    if (player().playing || player().loading) this.pause()
    else void this.play()
  }
  playDemo() {
    if (!player().queue.some((t) => t.id === demoQueue[0].id))
      patchPlayer((s) => ({ queue: [...s.queue, demoQueue[0]] }))
    return this.play(demoQueue[0].id)
  }
  step(n: number) {
    const id = nextId(n)
    if (id) void this.play(id)
  }
  async addUrl(value: string) {
    let url: URL
    try {
      url = new URL(value)
      if (!['http:', 'https:'].includes(url.protocol)) throw Error()
    } catch {
      notify(
        tr(
          'Enter an HTTP or HTTPS audio URL.',
          '请输入 HTTP 或 HTTPS 音频直链。',
        ),
      )
      return
    }
    const id = crypto.randomUUID()
    patchPlayer((s) => ({
      queue: [
        ...s.queue,
        {
          id,
          kind: 'url',
          url: url.href,
          title: url.pathname.split('/').pop() || url.hostname,
          artist: url.hostname,
          style: 'URL',
          duration: 0,
        },
      ],
    }))
    await this.play(id)
  }
  async capture(kind: 'mic' | 'system') {
    this.reset()
    const run = ++this.generation
    patchPlayer({ loading: true })
    let acquired: MediaStream | undefined
    try {
      const devices = navigator.mediaDevices
      if (!devices) throw Error('unavailable')
      const pending =
        kind === 'mic'
          ? devices.getUserMedia({
              audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
              },
            })
          : devices.getDisplayMedia({ video: true, audio: true })
      const [contextResult, streamResult] = await Promise.allSettled([
        this.activate(),
        pending,
      ])
      if (streamResult.status === 'rejected') throw streamResult.reason
      const stream = (acquired = streamResult.value)
      if (contextResult.status === 'rejected') throw contextResult.reason
      const ctx = contextResult.value
      if (run !== this.generation) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      if (!stream.getAudioTracks().length) throw Error('no-audio')
      this.liveStream = stream
      this.liveNode = ctx.createMediaStreamSource(stream)
      this.monitor!.gain.cancelScheduledValues(ctx.currentTime)
      this.monitor!.gain.setValueAtTime(0, ctx.currentTime)
      this.liveNode.connect(this.input!)
      for (const track of stream.getTracks())
        track.onended = () => {
          if (this.liveStream === stream) this.reset()
        }
      this.started = ctx.currentTime
      patchPlayer({ playing: true, loading: false, live: kind })
      this.syncVolume()
    } catch (e) {
      acquired?.getTracks().forEach((t) => t.stop())
      if (run !== this.generation) return
      patchPlayer({ loading: false })
      notify(
        e instanceof Error && e.message === 'no-audio'
          ? tr(
              'The shared tab has no audio track. Enable “Share tab audio” and try again.',
              '未获得音轨，请在共享时勾选“分享标签页音频”。',
            )
          : tr(
              'Audio input unavailable. Check the browser permission and selected device.',
              '音频输入不可用，请检查浏览器权限和所选设备。',
            ),
      )
    }
  }
  seek(t: number) {
    if (player().live) return
    const playing = player().playing
    this.pause()
    this.offset = Math.max(
      0,
      Math.min(this.buffer?.duration ?? selected()?.duration ?? 0, t),
    )
    if (playing) void this.play()
  }
  async importFiles(files: File[]) {
    const tracks = enqueueFiles(files)
    if (tracks.length < files.length)
      notify(
        tr(
          'Unsupported file format. Choose an audio file.',
          '不支持此格式，请选择音频文件。',
        ),
      )
    if (tracks.length) await this.play(tracks[0].id)
  }
  remove(id: string) {
    const track = player().queue.find((t) => t.id === id)
    const q = player().queue.filter((t) => t.id !== id)
    if (player().current === id) {
      this.reset()
      patchPlayer({ current: q[0]?.id ?? null })
    }
    if (track?.cover) URL.revokeObjectURL(track.cover)
    patchPlayer({ queue: q })
  }
}
export const audio = new AudioPlayer()
