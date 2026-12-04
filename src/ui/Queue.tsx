import {
  GripVertical,
  X,
  ChevronUp,
  ChevronDown,
  ListMusic,
  Play,
} from 'lucide-react'
import { usePlayer, moveTrack } from '../store/player'
import { audio } from '../audio/player'
import { formatTime, Cover } from './Transport'
import { useText } from '../i18n'
export default function Queue() {
  const p = usePlayer(),
    t = useText()
  return (
    <section className="queue panel">
      <h2>
        <ListMusic />
        {t('Play queue', '播放队列')}{' '}
        <small>{String(p.queue.length).padStart(2, '0')}</small>
      </h2>
      {p.queue.map((q, i) => (
        <div
          key={q.id}
          className={'queue-row ' + (q.id === p.current ? 'current' : '')}
          draggable
          onDragStart={(e) =>
            e.dataTransfer.setData('text/pulsescape-track', q.id)
          }
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const id = e.dataTransfer.getData('text/pulsescape-track')
            if (id) {
              e.preventDefault()
              e.stopPropagation()
              moveTrack(id, i)
            }
          }}
        >
          <GripVertical size={14} />
          <button className="q-track" onClick={() => void audio.play(q.id)}>
            <Cover index={q.demo} src={q.cover} />
            <span>
              <strong>{q.title}</strong>
              <small>
                {q.artist} · {q.style}
              </small>
            </span>
            <Play size={13} />
          </button>
          <time>{formatTime(q.duration)}</time>
          <button
            title={t('Move up', '上移')}
            disabled={i === 0}
            onClick={() => moveTrack(q.id, i - 1)}
          >
            <ChevronUp />
          </button>
          <button
            title={t('Move down', '下移')}
            disabled={i === p.queue.length - 1}
            onClick={() => moveTrack(q.id, i + 1)}
          >
            <ChevronDown />
          </button>
          <button
            title={t('Remove', '移除') + ' ' + q.title}
            onClick={() => audio.remove(q.id)}
          >
            <X />
          </button>
        </div>
      ))}
    </section>
  )
}
