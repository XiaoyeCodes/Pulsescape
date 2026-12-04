import {
  player,
  patchPlayer,
  updateTrack,
  type Track,
} from '../../store/player'
import { tr } from '../../i18n'
const audioExt = /\.(mp3|flac|wav|ogg|oga|opus|aac|m4a|mp4|aiff?|webm)$/i
export function candidate(file: File) {
  return (
    Boolean(
      file.type && document.createElement('audio').canPlayType(file.type),
    ) ||
    audioExt.test(file.name) ||
    file.type.startsWith('audio/')
  )
}
export async function addMetadata(
  track: Track,
  blob = track.file as Blob | undefined,
) {
  if (!blob) return
  try {
    const { parseBlob } = await import('music-metadata')
    const { common, format } = await parseBlob(blob, { duration: false })
    const pic = common.picture?.[0]
    const cover =
      pic && pic.data.byteLength < 8_000_000
        ? URL.createObjectURL(
            new Blob([new Uint8Array(pic.data)], { type: pic.format }),
          )
        : undefined

    const existing = player().queue.find((t) => t.id === track.id)
    if (!existing) {
      if (cover) URL.revokeObjectURL(cover)
      return
    }
    if (existing.cover) URL.revokeObjectURL(existing.cover)
    updateTrack(track.id, {
      title: common.title || track.title,
      artist: common.artist || track.artist,
      ...(format.duration ? { duration: format.duration } : {}),
      cover,
    })
  } catch {
    /* Malformed optional tags must not prevent playback. */
  }
}
export function enqueueFiles(files: File[]) {
  const tracks = files.filter(candidate).map(
    (file): Track => ({
      id: crypto.randomUUID(),
      kind: 'file',
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: tr('Local file', '本地音频'),
      style: file.name.split('.').pop()?.toUpperCase() || 'Audio',
      file,
      duration: 0,
    }),
  )
  patchPlayer((s) => ({ queue: [...s.queue, ...tracks] }))
  tracks.forEach((t) => void addMetadata(t))
  return tracks
}
async function readEntry(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile)
    return [
      await new Promise<File>((ok, fail) =>
        (entry as FileSystemFileEntry).file(ok, fail),
      ),
    ]
  const reader = (entry as FileSystemDirectoryEntry).createReader(),
    out: File[] = []
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((ok, fail) =>
      reader.readEntries(ok, fail),
    )
    if (!batch.length) break
    for (const child of batch) out.push(...(await readEntry(child)))
  }
  return out
}
export async function droppedFiles(dt: DataTransfer) {
  const entries = Array.from(dt.items)
    .map((i) => i.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => Boolean(e))
  const files = Array.from(dt.files)
  return entries.length
    ? (await Promise.all(entries.map(readEntry))).flat()
    : files
}
