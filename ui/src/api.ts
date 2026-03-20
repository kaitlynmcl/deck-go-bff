import type {
  DashboardResponse,
  EnrichedPass,
  GroundStation,
  HealthResponse,
  Pass,
  PassFilters,
  PatchRequest,
  Satellite,
  ScheduleRequest,
  TimelineDay,
} from './types'

const BASE = '/api'

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(body.error ?? res.statusText)
  }
  return res.json() as Promise<T>
}

// ── Health ────────────────────────────────────────────────────────────────────

export const getHealth = () => request<HealthResponse>('/health')

// ── Satellites ────────────────────────────────────────────────────────────────

export const getSatellites = () => request<Satellite[]>('/satellites')

// ── Ground Stations ───────────────────────────────────────────────────────────

export const getGroundStations = () => request<GroundStation[]>('/ground-stations')

// ── Passes ────────────────────────────────────────────────────────────────────

export function getPasses(filters?: Partial<PassFilters>): Promise<Pass[]> {
  const params = new URLSearchParams()
  if (filters?.satellite_id) params.set('satellite_id', filters.satellite_id)
  if (filters?.ground_station_id) params.set('ground_station_id', filters.ground_station_id)
  if (filters?.status) params.set('status', filters.status)
  const qs = params.toString()
  return request<Pass[]>(`/passes${qs ? `?${qs}` : ''}`)
}

export const getPass = (id: string) => request<Pass>(`/passes/${id}`)

export const schedulePass = (body: ScheduleRequest) =>
  request<Pass>('/passes', { method: 'POST', body: JSON.stringify(body) })

export const updatePass = (id: string, body: PatchRequest) =>
  request<Pass>(`/passes/${id}`, { method: 'PATCH', body: JSON.stringify(body) })

export const cancelPass = (id: string) =>
  request<Pass>(`/passes/${id}`, { method: 'DELETE' })

// ── BFF aggregation endpoints ──────────────────────────────────────────────────

/** Single round-trip that returns satellites, ground stations, stats,
 *  active passes, and upcoming passes — the primary dashboard load. */
export const getBffDashboard = () =>
  request<DashboardResponse>('/bff/dashboard')

/** All scheduled / in-progress passes enriched with full satellite &
 *  ground-station objects and time_to_aos_sec. */
export const getBffUpcomingPasses = () =>
  request<EnrichedPass[]>('/bff/passes/upcoming')

/** All passes grouped by UTC calendar date for a timeline view. */
export const getBffTimeline = () =>
  request<TimelineDay[]>('/bff/passes/timeline')
