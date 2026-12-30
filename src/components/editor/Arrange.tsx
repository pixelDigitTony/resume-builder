import { ChevronDown, ChevronUp, GripVertical, Eye, EyeOff } from 'lucide-react'
import type { Entry } from '../../types/resume'

export function moved<T>(items: T[], from: number, to: number) {
  if (
    !Number.isInteger(from) ||
    from === to ||
    from < 0 ||
    from >= items.length ||
    to < 0 ||
    to >= items.length
  )
    return items
  const result = [...items]
  result.splice(to, 0, ...result.splice(from, 1))
  return result
}
interface Controls {
  label: string
  group: string
  index: number
  count: number
  move: (from: number, to: number) => void
  hidden?: boolean
  toggle?: () => void
}
export function Arrange({ label, group, index, count, move, hidden, toggle }: Controls) {
  const style = 'p-1.5 rounded-md disabled:opacity-30 hover:bg-teal-50 hover:text-teal-800'
  const type = 'application/x-resume-' + group.toLowerCase()
  return (
    <div
      className="inline-flex items-center text-slate-500"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(type)) e.preventDefault()
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes(type)) return
        e.preventDefault()
        move(Number(e.dataTransfer.getData(type)), index)
      }}
    >
      {count > 1 && (
        <>
          <span
            title="Drag onto another handle"
            draggable
            onDragStart={(e) => e.dataTransfer.setData(type, String(index))}
            className="cursor-grab p-1"
          >
            <GripVertical size={15} />
          </span>
          <button
            type="button"
            className={style}
            disabled={!index}
            aria-label={'Move ' + label + ' up'}
            onClick={() => move(index, index - 1)}
          >
            <ChevronUp size={16} />
          </button>
          <button
            type="button"
            className={style}
            disabled={index === count - 1}
            aria-label={'Move ' + label + ' down'}
            onClick={() => move(index, index + 1)}
          >
            <ChevronDown size={16} />
          </button>
        </>
      )}
      {toggle && (
        <button
          type="button"
          className={style + ' ' + (hidden ? 'bg-amber-50 text-amber-800' : '')}
          aria-label={(hidden ? 'Show ' : 'Hide ') + label}
          onClick={toggle}
        >
          {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      )}
    </div>
  )
}
export function EntryControls<T extends Entry>({
  items,
  index,
  group,
  label,
  update,
}: {
  items: T[]
  index: number
  group: string
  label: string
  update: (list: T[]) => void
}) {
  return (
    <Arrange
      group={group}
      index={index}
      label={label}
      count={items.length}
      hidden={items[index].hidden}
      move={(i, j) => update(moved(items, i, j))}
      toggle={() => update(items.map((t, i) => (i === index ? { ...t, hidden: !t.hidden } : t)))}
    />
  )
}

export function BulletControls({
  entry,
  index,
  update,
}: {
  entry: { id: string; bullets: string[]; hiddenBullets?: boolean[] }
  index: number
  update: (values: { bullets: string[]; hiddenBullets: boolean[] }) => void
}) {
  const { bullets, id } = entry
  const hidden = bullets.map((_, i) => !!entry.hiddenBullets?.[i])
  return (
    <Arrange
      label={'bullet ' + (index + 1)}
      group={id}
      index={index}
      count={bullets.length}
      move={(a, b) => update({ bullets: moved(bullets, a, b), hiddenBullets: moved(hidden, a, b) })}
      hidden={hidden[index]}
      toggle={() =>
        update({ bullets, hiddenBullets: hidden.map((v, i) => (i === index ? !v : v)) })
      }
    />
  )
}
