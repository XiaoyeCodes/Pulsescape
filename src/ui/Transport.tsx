import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  VolumeX,
  Volume2,
  Repeat,
  Repeat1,
  Shuffle,
  AudioLines,
  LoaderCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { audio } from '../audio/player'
import { analysis } from '../audio/analysis-link'
import { usePlayer, patchPlayer } from '../store/player'
import { useText } from '../i18n'
export function formatTime(s: number) {
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
}
export function Cover({ index = 0, src }: { index?: number; src?: string }) {
  return (
    <span className={'cover cover-' + index} aria-hidden="true">
      {src ? <img src={src} alt="" /> : <AudioLines size={25} />}
    </span>
  )
}
export default function Transport() {
  const p = usePlayer(),
    t = useText(),
    track = p.queue.find((q) => q.id === p.current)
  const [time, setTime] = useState(0)
  useEffect(() => {
    const i = setInterval(() => setTime(audio.position()), 120)
    return () => clearInterval(i)
  }, [])
  const peaks = p.live
    ? Array.from(analysis.latest.waveform, Math.abs)
    : (track?.peaks ?? [])
  return (
    <section className="transport panel" aria-label={t('Player', '播放器')}>
      <div className="trackline">
        <Cover index={track?.demo} src={track?.cover} />
        <div className="trackname">
          <strong>
            {p.live
              ? t('Live input', '实时输入')
              : track?.title || t('Empty queue', '队列为空')}
          </strong>
          <small>
            {p.live
              ? p.live === 'mic'
                ? t('Microphone', '麦克风')
                : t('System audio', '系统音频')
              : track?.artist}{' '}
            {!p.live && track && ' · ' + track.style}
          </small>
        </div>
        <div className="playbuttons">
          <button
            className={p.shuffle ? 'active' : ''}
            title={t('Shuffle', '随机播放')}
            aria-pressed={p.shuffle}
            onClick={() => patchPlayer({ shuffle: !p.shuffle })}
          >
            <Shuffle />
          </button>
          <button
            title={t('Previous track', '上一首')}
            onClick={() => audio.step(-1)}
          >
            <SkipBack />
          </button>
          <button
            className="playbtn"
            title={p.playing ? t('Pause', '暂停') : t('Play', '播放')}
            onClick={() => audio.toggle()}
          >
            {p.loading ? (
              <LoaderCircle className="spin" />
            ) : p.playing ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
          </button>
          <button
            title={t('Next track', '下一首')}
            onClick={() => audio.step(1)}
          >
            <SkipForward />
          </button>
          <button
            className={p.repeat !== 'off' ? 'active' : ''}
            title={t('Repeat', '循环') + ' · ' + p.repeat}
            onClick={() =>
              patchPlayer({
                repeat:
                  p.repeat === 'off'
                    ? 'all'
                    : p.repeat === 'all'
                      ? 'one'
                      : 'off',
              })
            }
          >
            {p.repeat === 'one' ? <Repeat1 /> : <Repeat />}
          </button>
        </div>
        <div className="volume">
          <button
            title={p.muted ? t('Unmute', '取消静音') : t('Mute', '静音')}
            onClick={() => audio.mute()}
          >
            {p.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <input
            aria-label={t('Volume', '音量')}
            type="range"
            min="0"
            max="1"
            step=".01"
            value={p.volume}
            onChange={(e) => audio.volume(+e.target.value)}
          />
        </div>
      </div>
      <div className="timeline">
        <time>{formatTime(time)}</time>
        <div className="waveprogress">
          <svg
            viewBox="0 0 480 28"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {peaks.map((v, i) => (
              <path
                key={i}
                stroke={
                  i / peaks.length < time / (track?.duration || 1)
                    ? '#ff7945'
                    : '#777672'
                }
                strokeWidth="1.7"
                d={`M${(i * 480) / peaks.length} ${14 - 12 * v}v${Math.max(2, 24 * v)}`}
              />
            ))}
          </svg>
          <input
            type="range"
            aria-label={t('Seek', '播放进度')}
            min="0"
            max={track?.duration || 1}
            step=".1"
            disabled={!!p.live}
            value={Math.min(time, track?.duration || 1)}
            onChange={(e) => {
              audio.seek(+e.target.value)
              setTime(+e.target.value)
            }}
          />
        </div>
        <time>
          {p.live ? t('LIVE', '实时') : formatTime(track?.duration || 0)}
        </time>
      </div>
    </section>
  )
}
