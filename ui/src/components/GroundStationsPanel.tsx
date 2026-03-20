import type { GroundStation } from '../types'

interface Props {
  stations: GroundStation[]
  loading: boolean
}

export function GroundStationsPanel({ stations, loading }: Props) {
  return (
    <div className="rounded-lg border border-slate-700/60 bg-space-800">
      <div className="border-b border-slate-700/60 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-200">Ground Stations</h2>
      </div>
      {loading ? (
        <div className="p-6 text-center text-sm text-slate-500">Loading…</div>
      ) : (
        <ul className="divide-y divide-slate-700/40">
          {stations.map((gs) => (
            <li key={gs.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium text-slate-200">
                    {gs.name}
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ring-1 ${
                      gs.active
                        ? 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20'
                        : 'bg-slate-500/10 text-slate-500 ring-slate-500/20'
                    }`}
                  >
                    {gs.active ? 'ACTIVE' : 'OFFLINE'}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-slate-500">{gs.location}</p>
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  {gs.latitude.toFixed(4)}°, {gs.longitude.toFixed(4)}°
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
