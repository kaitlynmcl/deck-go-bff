import { useCallback, useEffect, useState } from 'react'
import type { DashboardResponse, GroundStation, Pass, PassFilters, Satellite, TimelineDay } from './types'
import { getBffDashboard, getBffTimeline, getHealth, getPasses } from './api'
import { Header } from './components/Header'
import { StatsBar } from './components/StatsBar'
import { PassesTable } from './components/PassesTable'
import { SatellitesPanel } from './components/SatellitesPanel'
import { GroundStationsPanel } from './components/GroundStationsPanel'
import { SchedulePassModal } from './components/SchedulePassModal'
import { TimelineView } from './components/TimelineView'

type Tab = 'passes' | 'timeline' | 'satellites' | 'stations'

const TABS: { id: Tab; label: string }[] = [
  { id: 'passes', label: 'Passes' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'satellites', label: 'Satellites' },
  { id: 'stations', label: 'Ground Stations' },
]

const REFRESH_INTERVAL_MS = 30_000

export default function App() {
  const [tab, setTab] = useState<Tab>('passes')
  const [healthy, setHealthy] = useState<boolean | null>(null)
  const [passes, setPasses] = useState<Pass[]>([])
  const [satellites, setSatellites] = useState<Satellite[]>([])
  const [groundStations, setGroundStations] = useState<GroundStation[]>([])
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null)
  const [timeline, setTimeline] = useState<TimelineDay[]>([])
  const [filters, setFilters] = useState<PassFilters>({
    satellite_id: '',
    ground_station_id: '',
    status: '',
  })
  const [loadingPasses, setLoadingPasses] = useState(true)
  const [loadingTimeline, setLoadingTimeline] = useState(false)
  const [loadingSats, setLoadingSats] = useState(true)
  const [loadingGS, setLoadingGS] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [showSchedule, setShowSchedule] = useState(false)

  // ── Data fetching ────────────────────────────────────────────────────────────

  const fetchHealth = useCallback(async () => {
    try {
      await getHealth()
      setHealthy(true)
    } catch {
      setHealthy(false)
    }
  }, [])

  // Primary BFF call — replaces three separate fetches on initial load.
  const fetchDashboard = useCallback(async () => {
    try {
      const data = await getBffDashboard()
      setDashboard(data)
      setSatellites(data.satellites)
      setGroundStations(data.ground_stations)
    } finally {
      setLoadingSats(false)
      setLoadingGS(false)
    }
  }, [])

  const fetchPasses = useCallback(async () => {
    try {
      const data = await getPasses(filters)
      setPasses(data)
    } finally {
      setLoadingPasses(false)
    }
  }, [filters])

  const fetchTimeline = useCallback(async () => {
    setLoadingTimeline(true)
    try {
      const data = await getBffTimeline()
      setTimeline(data)
    } finally {
      setLoadingTimeline(false)
    }
  }, [])

  const refresh = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true)
    await Promise.all([fetchHealth(), fetchDashboard(), fetchPasses()])
    if (showSpinner) setRefreshing(false)
  }, [fetchHealth, fetchDashboard, fetchPasses])

  // Initial load via BFF dashboard endpoint
  useEffect(() => {
    void refresh()
  }, [refresh])

  // Re-fetch passes when filters change
  useEffect(() => {
    setLoadingPasses(true)
    void fetchPasses()
  }, [fetchPasses])

  // Fetch timeline lazily when the tab is first opened
  useEffect(() => {
    if (tab === 'timeline' && timeline.length === 0) {
      void fetchTimeline()
    }
  }, [tab, timeline.length, fetchTimeline])

  // Auto-refresh passes every 30 s
  useEffect(() => {
    const id = setInterval(() => void fetchPasses(), REFRESH_INTERVAL_MS)
    return () => clearInterval(id)
  }, [fetchPasses])

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        healthy={healthy}
        onRefresh={() => void refresh(true)}
        refreshing={refreshing}
      />

      {/* Main layout */}
      <div className="flex flex-1 flex-col gap-5 p-5">
        {/* Stats bar */}
        <StatsBar passes={passes} bffStats={dashboard?.stats} />

        {/* Active passes banner (BFF-enriched) */}
        {dashboard && dashboard.active_passes.length > 0 && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              {dashboard.active_passes.length} pass{dashboard.active_passes.length !== 1 ? 'es' : ''} in progress
            </div>
            <div className="flex flex-wrap gap-4">
              {dashboard.active_passes.map((ep) => (
                <div key={ep.pass.id} className="text-xs text-emerald-300">
                  <span className="font-medium">{ep.pass.satellite_name}</span>
                  <span className="text-emerald-600"> → </span>
                  <span>{ep.pass.ground_station}</span>
                  <span className="ml-2 font-mono text-emerald-500">
                    {ep.pass.max_elevation_deg.toFixed(1)}° elev
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming passes (BFF enriched — next 3 h) */}
        {dashboard && dashboard.upcoming_passes.length > 0 && (
          <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-400">
              Upcoming in next 3 h ({dashboard.upcoming_passes.length})
            </div>
            <div className="flex flex-wrap gap-4">
              {dashboard.upcoming_passes.map((ep) => {
                const mins = Math.round(ep.time_to_aos_sec / 60)
                return (
                  <div key={ep.pass.id} className="text-xs">
                    <span className="font-medium text-slate-200">{ep.pass.satellite_name}</span>
                    <span className="text-slate-600"> → </span>
                    <span className="text-slate-400">{ep.pass.ground_station}</span>
                    <span className="ml-2 font-mono text-blue-400">T−{mins}m</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-700/60 pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded-t px-4 py-2 text-sm font-medium transition-colors ${
                tab === t.id
                  ? 'border-b-2 border-blue-500 text-blue-400'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}

          {/* Schedule button */}
          {tab === 'passes' && (
            <button
              onClick={() => setShowSchedule(true)}
              className="ml-auto flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
            >
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Schedule Pass
            </button>
          )}
        </div>

        {/* Tab content */}
        {tab === 'passes' && (
          <PassesTable
            passes={passes}
            satellites={satellites}
            groundStations={groundStations}
            filters={filters}
            onFiltersChange={setFilters}
            onDataChange={() => void fetchPasses()}
            loading={loadingPasses}
          />
        )}

        {tab === 'timeline' && (
          <TimelineView
            timeline={timeline}
            loading={loadingTimeline}
            onRefresh={() => void fetchTimeline()}
          />
        )}

        {tab === 'satellites' && (
          <SatellitesPanel satellites={satellites} loading={loadingSats} />
        )}

        {tab === 'stations' && (
          <GroundStationsPanel stations={groundStations} loading={loadingGS} />
        )}
      </div>

      {/* Schedule modal */}
      {showSchedule && (
        <SchedulePassModal
          satellites={satellites}
          groundStations={groundStations}
          onClose={() => setShowSchedule(false)}
          onCreated={async () => {
            setShowSchedule(false)
            await fetchPasses()
          }}
        />
      )}
    </div>
  )
}
