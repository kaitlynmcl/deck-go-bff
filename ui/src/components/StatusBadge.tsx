import type { PassStatus } from '../types'

const CONFIG: Record<
  PassStatus,
  { label: string; bg: string; text: string; ring: string; dot: string }
> = {
  scheduled: {
    label: 'SCHEDULED',
    bg: 'bg-blue-500/15',
    text: 'text-blue-300',
    ring: 'ring-blue-500/30',
    dot: 'bg-blue-400',
  },
  in_progress: {
    label: 'IN PROGRESS',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    ring: 'ring-emerald-500/30',
    dot: 'bg-emerald-400 animate-pulse',
  },
  completed: {
    label: 'COMPLETED',
    bg: 'bg-slate-500/15',
    text: 'text-slate-400',
    ring: 'ring-slate-500/30',
    dot: 'bg-slate-400',
  },
  cancelled: {
    label: 'CANCELLED',
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    ring: 'ring-red-500/30',
    dot: 'bg-red-500',
  },
}

interface Props {
  status: PassStatus
  size?: 'sm' | 'md'
}

export function StatusBadge({ status, size = 'md' }: Props) {
  const c = CONFIG[status] ?? CONFIG.scheduled
  const sizeClass = size === 'sm' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded font-mono font-semibold ring-1 ${c.bg} ${c.text} ${c.ring} ${sizeClass}`}
    >
      <span className={`inline-block h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  )
}
