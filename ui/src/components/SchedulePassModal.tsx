import { useState } from 'react'
import type { GroundStation, Satellite, ScheduleRequest } from '../types'
import { schedulePass } from '../api'

interface Props {
  satellites: Satellite[]
  groundStations: GroundStation[]
  onClose: () => void
  onCreated: () => void
}

function toLocalDatetimeValue(d: Date) {
  // Returns yyyy-MM-ddTHH:mm format for <input type="datetime-local">
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  )
}

export function SchedulePassModal({ satellites, groundStations, onClose, onCreated }: Props) {
  const nowPlus30 = new Date(Date.now() + 30 * 60 * 1000)
  const nowPlus45 = new Date(Date.now() + 45 * 60 * 1000)

  const [form, setForm] = useState({
    satellite_id: satellites[0]?.id ?? '',
    ground_station_id: groundStations.find((g) => g.active)?.id ?? groundStations[0]?.id ?? '',
    aos: toLocalDatetimeValue(nowPlus30),
    los: toLocalDatetimeValue(nowPlus45),
    frequency_mhz: '137.620',
    notes: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const aosDate = new Date(form.aos)
    const losDate = new Date(form.los)
    if (losDate <= aosDate) {
      setError('LOS must be after AOS.')
      setSubmitting(false)
      return
    }

    const body: ScheduleRequest = {
      satellite_id: form.satellite_id,
      ground_station_id: form.ground_station_id,
      aos: aosDate.toISOString(),
      los: losDate.toISOString(),
      frequency_mhz: parseFloat(form.frequency_mhz),
      notes: form.notes,
    }

    try {
      await schedulePass(body)
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-200 placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50'
  const labelClass = 'mb-1 block text-xs font-medium text-slate-400'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-space-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/60 px-5 py-4">
          <h2 className="font-semibold text-slate-100">Schedule New Pass</h2>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-500 hover:bg-slate-700 hover:text-slate-300"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div className="grid grid-cols-2 gap-4">
            {/* Satellite */}
            <div>
              <label className={labelClass}>Satellite</label>
              <select className={inputClass} value={form.satellite_id} onChange={set('satellite_id')}>
                {satellites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Ground Station */}
            <div>
              <label className={labelClass}>Ground Station</label>
              <select className={inputClass} value={form.ground_station_id} onChange={set('ground_station_id')}>
                {groundStations.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} {!g.active ? '(offline)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* AOS */}
            <div>
              <label className={labelClass}>AOS — Acquisition of Signal</label>
              <input type="datetime-local" className={inputClass} value={form.aos} onChange={set('aos')} required />
            </div>
            {/* LOS */}
            <div>
              <label className={labelClass}>LOS — Loss of Signal</label>
              <input type="datetime-local" className={inputClass} value={form.los} onChange={set('los')} required />
            </div>
          </div>

          {/* Frequency */}
          <div>
            <label className={labelClass}>Frequency (MHz)</label>
            <input
              type="number"
              step="0.001"
              min="1"
              className={inputClass}
              value={form.frequency_mhz}
              onChange={set('frequency_mhz')}
              placeholder="137.620"
            />
          </div>

          {/* Notes */}
          <div>
            <label className={labelClass}>Notes (optional)</label>
            <textarea
              className={`${inputClass} resize-none`}
              rows={2}
              value={form.notes}
              onChange={set('notes')}
              placeholder="e.g. downlink priority, special ops…"
            />
          </div>

          {error && (
            <div className="rounded border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-600 px-4 py-2 text-sm text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? 'Scheduling…' : 'Schedule Pass'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
