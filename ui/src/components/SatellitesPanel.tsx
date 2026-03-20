import type { Satellite } from '../types'

interface Props {
  satellites: Satellite[]
  loading: boolean
}

const TYPE_COLOR: Record<string, string> = {
  LEO: 'text-violet-400 bg-violet-500/10 ring-violet-500/20',
  MEO: 'text-amber-400 bg-amber-500/10 ring-amber-500/20',
  GEO: 'text-cyan-400 bg-cyan-500/10 ring-cyan-500/20',
}

export function SatellitesPanel({ satellites, loading }: Props) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-space-800">
      <div className="border-b border-slate-700/60 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-200">Satellites</h2>
      </div>
      {loading ? (
        <div className="p-6 text-center text-sm text-slate-500">Loading…</div>
      ) : (
        <ul className="divide-y divide-slate-700/40">
          {satellites.map((sat) => (
            <li key={sat.id} className="flex items-start gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-slate-200">
                    {sat.name}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ring-1 ${TYPE_COLOR[sat.type] ?? ''}`}
                  >
                    {sat.type}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">{sat.description}</p>
                <div className="mt-1 flex gap-3 font-mono text-[11px] text-slate-500">
                  <span>NORAD {sat.norad_id}</span>
                  <span>{sat.altitude_km} km</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
