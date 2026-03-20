import type { EnrichedPass, TimelineDay } from '../types'
import { StatusBadge } from './StatusBadge'
import type { PassStatus } from '../types'

interface Props {
  timeline: TimelineDay[]
  loading: boolean
  onRefresh: () => void
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function formatDuration(min: number) {
  const m = Math.floor(min)
  const s = Math.round((min - m) * 60)
  return `${m}m ${s}s`
}

function timeToAOSLabel(sec: number): string {
  if (sec < 0) return 'started'
  const m = Math.round(sec / 60)
  if (m < 60) return `T−${m}m`
  const h = Math.floor(m / 60)
  const rem = m % 60
  return `T−${h}h ${rem}m`
}

function PassCard({ ep }: { ep: EnrichedPass }) {
  const p = ep.pass
  return (
    <div
      className={`rounded-lg border px-4 py-3 ${
        ep.is_active
          ? 'border-emerald-500/30 bg-emerald-500/5'
          : 'border-slate-700/60 bg-space-800'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-200">{p.satellite_name}</span>
            <span className="text-slate-600">→</span>
            <span className="text-slate-400">{p.ground_station}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-3 font-mono text-xs text-slate-500">
            <span>{formatTime(p.aos)} – {formatTime(p.los)}</span>
            <span>{formatDuration(ep.duration_min)}</span>
            <span>{p.max_elevation_deg > 0 ? `${p.max_elevation_deg.toFixed(1)}° elev` : '—'}</span>
            <span>{p.frequency_mhz} MHz</span>
          </div>
          {/* BFF-enriched satellite detail */}
          <div className="mt-1.5 flex gap-3 text-xs text-slate-600">
            <span>NORAD {ep.satellite.norad_id}</span>
            <span>{ep.satellite.altitude_km} km</span>
            <span>{ep.satellite.type}</span>
            <span className={ep.ground_station_detail.active ? 'text-emerald-600' : 'text-red-800'}>
              {ep.ground_station_detail.active ? 'station active' : 'station offline'}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <StatusBadge status={p.status as PassStatus} size="sm" />
          {ep.is_upcoming && (
            <span className="font-mono text-[11px] text-blue-400">
              {timeToAOSLabel(ep.time_to_aos_sec)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export function TimelineView({ timeline, loading, onRefresh }: Props) {
  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-slate-500">Loading timeline…</div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Passes grouped by UTC date · enriched by BFF with satellite & station detail
        </p>
        <button
          onClick={onRefresh}
          className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-700"
        >
          Refresh
        </button>
      </div>

      {timeline.length === 0 && (
        <div className="py-12 text-center text-sm text-slate-500">No passes found.</div>
      )}

      {timeline.map((day) => (
        <div key={day.date}>
          {/* Day header */}
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono text-sm font-semibold text-slate-300">{day.date}</span>
            <span className="text-xs text-slate-600">
              {day.passes.length} pass{day.passes.length !== 1 ? 'es' : ''}
            </span>
            <div className="h-px flex-1 bg-slate-700/60" />
          </div>

          {/* Pass cards */}
          <div className="flex flex-col gap-2">
            {day.passes.map((ep) => (
              <PassCard key={ep.pass.id} ep={ep} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
