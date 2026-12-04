import { output } from '../visuals/core/engine'
import { audio } from '../audio/player'
import { tr } from '../i18n'
export function download(blob: Blob, name: string) {
  const a = document.createElement('a'),
    url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export async function screenshot() {
  if (!output) throw Error(tr('Preview unavailable', '预览不可用'))
  const blob = await new Promise<Blob | null>((r) =>
    output!.toBlob(r, 'image/png'),
  )
  if (!blob) throw Error(tr('Could not save the image', '截图失败'))
  download(blob, 'Pulsescape-' + Date.now() + '.png')
}
export function canRecord() {
  return (
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function' &&
    !!recordMime()
  )
}
function recordMime() {
  return [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ].find((type) => MediaRecorder.isTypeSupported(type))
}
export interface Recording {
  stop: () => void
  finished: Promise<Blob>
}
export async function record(
  seconds: number,
  height: number,
): Promise<Recording> {
  if (!canRecord() || !output)
    throw Error(
      tr(
        'WebM recording is unavailable in this browser.',
        '此浏览器不支持 WebM 录制。',
      ),
    )
  await audio.activate()
  const source = output,
    canvas = document.createElement('canvas')
  canvas.height = height
  canvas.width = Math.round(((source.width / source.height) * height) / 2) * 2
  const ctx = canvas.getContext('2d', { alpha: false })!,
    video = canvas.captureStream(30),
    mic = audio.recording!.stream.getAudioTracks()[0].clone()
  const stream = new MediaStream([...video.getVideoTracks(), mic]),
    chunks: Blob[] = []
  let recorder: MediaRecorder | undefined,
    raf = 0,
    timer: ReturnType<typeof setTimeout> | undefined
  const cleanup = () => {
    clearTimeout(timer)
    cancelAnimationFrame(raf)
    stream.getTracks().forEach((t) => t.stop())
  }
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: recordMime(),
      videoBitsPerSecond: height >= 1080 ? 8_000_000 : 4_000_000,
    })
    const active = recorder,
      draw = () => {
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
        raf = requestAnimationFrame(draw)
      }
    draw()
    const finished = new Promise<Blob>((resolve, reject) => {
      active.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      active.onerror = () => {
        cleanup()
        reject(Error(tr('Recording failed', '录制失败')))
      }
      active.onstop = () => {
        cleanup()
        resolve(new Blob(chunks, { type: 'video/webm' }))
      }
    })
    const stop = () => {
      if (active.state !== 'inactive') active.stop()
    }
    active.start(250)
    timer = setTimeout(stop, Math.max(1, seconds) * 1000)
    return { stop, finished }
  } catch (e) {
    cleanup()
    throw e
  }
}
