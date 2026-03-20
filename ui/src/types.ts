export interface Satellite {
  id: string
  name: string
  norad_id: number
  type: 'LEO' | 'MEO' | 'GEO'
  description: string
  altitude_km: number
}

export interface GroundStation {
  id: string
  name: string
  location: string
  latitude: number
  longitude: number
  active: boolean
}

export type PassStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled'

export interface Pass {
  id: string
  satellite_id: string
  satellite_name: string
  ground_station_id: string
  ground_station: string
  aos: string   // ISO-8601
  los: string   // ISO-8601
  max_elevation_deg: number
  frequency_mhz: number
  status: PassStatus
  duration_sec: number
  notes: string
}

export interface ScheduleRequest {
  satellite_id: string
  ground_station_id: string
  aos: string          // RFC3339
  los: string          // RFC3339
  frequency_mhz: number
  notes: string
}

export interface PatchRequest {
  status?: PassStatus
  notes?: string
}

export interface HealthResponse {
  status: string
  service: string
  time: string
}

export interface PassFilters {
  satellite_id: string
  ground_station_id: string
  status: string
}

// ── BFF response types ──────────────────────────────────────────────────────

/** A Pass enriched by the BFF with full satellite/ground-station objects
 *  and pre-computed convenience fields so the UI never has to join or derive. */
export interface EnrichedPass {
  pass: Pass
  satellite: Satellite
  ground_station_detail: GroundStation
  /** Seconds until AOS — negative means AOS already passed */
  time_to_aos_sec: number
  duration_min: number
  is_active: boolean
  is_upcoming: boolean
}

export interface PassStats {
  total: number
  scheduled: number
  in_progress: number
  completed: number
  cancelled: number
}

/** Single aggregated response for the dashboard's initial load.
 *  Replaces three separate API calls with one round-trip. */
export interface DashboardResponse {
  satellites: Satellite[]
  ground_stations: GroundStation[]
  stats: PassStats
  active_passes: EnrichedPass[]
  /** Upcoming passes with AOS within the next 3 hours */
  upcoming_passes: EnrichedPass[]
  generated_at: string
}

export interface TimelineDay {
  date: string           // YYYY-MM-DD (UTC)
  passes: EnrichedPass[]
}
