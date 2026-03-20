import type { Pass, PassStats } from '../types'

interface Props {
  passes: Pass[]
  /** When provided, prefer the BFF-aggregated counts (more accurate). */
  bffStats?: PassStats
}

const STATS = [
  { key: 'all', label: 'Total Passes', color: 'text-white' },
  { key: 'scheduled', label: 'Scheduled', color: 'text-blue-400' },
  { key: 'in_progress', label: 'In Progress', color: 'text-emerald-400' },
  { key: 'completed', label: 'Completed', color: 'text-slate-400' },
  { key: 'cancelled', label: 'Cancelled', color: 'text-red-400' },
] as const

export function StatsBar({ passes, bffStats }: Props) {
  // Use BFF stats when available (covers passes outside the current filter),
  // otherwise fall back to counting the filtered local snapshot.
  const counts: Record<string, number> = bffStats
    ? {
        all: bffStats.total,
        scheduled: bffStats.scheduled,
        in_progress: bffStats.in_progress,
        completed: bffStats.completed,
        cancelled: bffStats.cancelled,
      }
    : { all: passes.length }

  if (!bffStats) {
    for (const p of passes) {
      counts[p.status] = (counts[p.status] ?? 0) + 1
    }
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {STATS.map((s) => (
        <div
          key={s.key}
          className="rounded-lg border border-slate-700/60 bg-space-800 px-4 py-3"
        >
          <div className={`font-mono text-2xl font-semibold tabular-nums ${s.color}`}>
            {counts[s.key] ?? 0}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{s.label}</div>
        </div>
      ))}
    </div>
  )
}
