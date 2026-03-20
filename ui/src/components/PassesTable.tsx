import { useState } from 'react'
import type { GroundStation, Pass, PassFilters, PassStatus, Satellite } from '../types'
import { cancelPass, updatePass } from '../api'
import { StatusBadge } from './StatusBadge'

interface Props {
  passes: Pass[]
  satellites: Satellite[]
  groundStations: GroundStation[]
  filters: PassFilters
  onFiltersChange: (f: PassFilters) => void
  onDataChange: () => void
  loading: boolean
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}m ${s}s`
}

interface EditRowState {
  passId: string
  status: PassStatus
  notes: string
  saving: boolean
}

export function PassesTable({
  passes,
  satellites,
  groundStations,
  filters,
  onFiltersChange,
  onDataChange,
  loading,
}: Props) {
  const [editing, setEditing] = useState<EditRowState | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)

  const setFilter = (key: keyof PassFilters) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    onFiltersChange({ ...filters, [key]: e.target.value })

  const startEdit = (p: Pass) =>
    setEditing({ passId: p.id, status: p.status as PassStatus, notes: p.notes, saving: false })

  const saveEdit = async () => {
    if (!editing) return
    setEditing((e) => e && { ...e, saving: true })
    try {
      await updatePass(editing.passId, { status: editing.status, notes: editing.notes })
      setEditing(null)
      onDataChange()
    } catch {
      setEditing((e) => e && { ...e, saving: false })
    }
  }

  const handleCancel = async (id: string) => {
    setCancelling(id)
    try {
      await cancelPass(id)
      onDataChange()
    } finally {
      setCancelling(null)
    }
  }

  const selectClass =
    'rounded border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 focus:border-blue-500 focus:outline-none'

  return (
    <div className="flex flex-col gap-3">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select className={selectClass} value={filters.satellite_id} onChange={setFilter('satellite_id')}>
          <option value="">All Satellites</option>
          {satellites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select className={selectClass} value={filters.ground_station_id} onChange={setFilter('ground_station_id')}>
          <option value="">All Stations</option>
          {groundStations.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <select className={selectClass} value={filters.status} onChange={setFilter('status')}>
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <span className="ml-auto font-mono text-xs text-slate-500">
          {passes.length} pass{passes.length !== 1 ? 'es' : ''}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-700/60">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 bg-slate-800/60 text-left text-xs font-medium uppercase tracking-wider text-slate-500">
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Satellite</th>
              <th className="px-4 py-3">Ground Station</th>
              <th className="px-4 py-3">AOS</th>
              <th className="px-4 py-3">LOS</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Elev °</th>
              <th className="px-4 py-3">Freq MHz</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/40">
            {loading && (
              <tr>
                <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                  Loading passes…
                </td>
              </tr>
            )}
            {!loading && passes.length === 0 && (
              <tr>
                <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                  No passes match the current filters.
                </td>
              </tr>
            )}
            {passes.map((p) => {
              const isEditing = editing?.passId === p.id
              const isCancelling = cancelling === p.id
              return (
                <tr
                  key={p.id}
                  className={`transition-colors ${
                    p.status === 'in_progress'
                      ? 'bg-emerald-500/5'
                      : p.status === 'cancelled'
                      ? 'opacity-50'
                      : ''
                  } hover:bg-slate-800/40`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.id}</td>

                  <td className="px-4 py-3 font-medium text-slate-200">{p.satellite_name}</td>

                  <td className="px-4 py-3 text-slate-300">{p.ground_station}</td>

                  <td className="px-4 py-3 font-mono text-xs text-slate-300">
                    <div>{formatDate(p.aos)}</div>
                    <div className="text-slate-500">{formatTime(p.aos)}</div>
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-slate-300">
                    <div>{formatDate(p.los)}</div>
                    <div className="text-slate-500">{formatTime(p.los)}</div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-400">
                    {formatDuration(p.duration_sec)}
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-slate-400">
                    {p.max_elevation_deg > 0 ? `${p.max_elevation_deg.toFixed(1)}°` : '—'}
                  </td>

                  <td className="px-4 py-3 font-mono text-xs text-slate-400">
                    {p.frequency_mhz}
                  </td>

                  {/* Status — editable */}
                  <td className="px-4 py-3">
                    {isEditing ? (
                      <select
                        className="rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                        value={editing.status}
                        onChange={(e) =>
                          setEditing((ed) => ed && { ...ed, status: e.target.value as PassStatus })
                        }
                      >
                        <option value="scheduled">scheduled</option>
                        <option value="in_progress">in_progress</option>
                        <option value="completed">completed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    ) : (
                      <StatusBadge status={p.status as PassStatus} />
                    )}
                  </td>

                  {/* Notes — editable */}
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {isEditing ? (
                      <input
                        className="w-36 rounded border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-200"
                        value={editing.notes}
                        onChange={(e) =>
                          setEditing((ed) => ed && { ...ed, notes: e.target.value })
                        }
                      />
                    ) : (
                      <span className="max-w-[10rem] truncate block">{p.notes || '—'}</span>
                    )}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3 text-right">
                    {isEditing ? (
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={saveEdit}
                          disabled={editing.saving}
                          className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditing(null)}
                          className="rounded border border-slate-600 px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end gap-1">
                        {p.status !== 'cancelled' && p.status !== 'completed' && (
                          <>
                            <button
                              onClick={() => startEdit(p)}
                              className="rounded border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-700 hover:text-slate-200"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleCancel(p.id)}
                              disabled={isCancelling}
                              className="rounded border border-red-800/60 px-2.5 py-1 text-xs text-red-400 hover:bg-red-900/30 disabled:opacity-50"
                            >
                              {isCancelling ? '…' : 'Cancel'}
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
