package main

// bff.go — BFF (Backend for Frontend) layer
//
// Responsibilities:
//   - Define UI-tailored response types (EnrichedPass, DashboardResponse, etc.)
//   - Expose simulated upstream service clients that, in production, become real
//     HTTP/gRPC calls to separate microservices.
//   - Aggregate + enrich upstream data into single-round-trip payloads shaped
//     for the React dashboard rather than exposing raw domain models.
//
// BFF routes registered in main.go:
//   GET /api/bff/dashboard          → bffDashboardHandler
//   GET /api/bff/passes/upcoming    → bffUpcomingPassesHandler
//   GET /api/bff/passes/timeline    → bffTimelineHandler

import (
	"net/http"
	"time"
)

// ── BFF response types ────────────────────────────────────────────────────────

// EnrichedPass is a Pass with full Satellite and GroundStation objects embedded,
// plus BFF-computed convenience fields the UI would otherwise have to derive.
type EnrichedPass struct {
	Pass                Pass          `json:"pass"`
	SatelliteDetail     Satellite     `json:"satellite"`
	GroundStationDetail GroundStation `json:"ground_station_detail"`
	TimeToAOSSec        int64         `json:"time_to_aos_sec"` // negative = AOS already passed
	DurationMin         float64       `json:"duration_min"`
	IsActive            bool          `json:"is_active"`
	IsUpcoming          bool          `json:"is_upcoming"` // AOS within next 3 h
}

type PassStats struct {
	Total      int `json:"total"`
	Scheduled  int `json:"scheduled"`
	InProgress int `json:"in_progress"`
	Completed  int `json:"completed"`
	Cancelled  int `json:"cancelled"`
}

// DashboardResponse is the aggregated payload for the React dashboard's
// initial load — one round-trip instead of three.
type DashboardResponse struct {
	Satellites     []Satellite    `json:"satellites"`
	GroundStations []GroundStation `json:"ground_stations"`
	Stats          PassStats      `json:"stats"`
	ActivePasses   []EnrichedPass `json:"active_passes"`
	UpcomingPasses []EnrichedPass `json:"upcoming_passes"` // AOS within next 3 h
	GeneratedAt    string         `json:"generated_at"`
}

// TimelineDay groups enriched passes by UTC calendar date.
type TimelineDay struct {
	Date   string         `json:"date"`   // YYYY-MM-DD (UTC)
	Passes []EnrichedPass `json:"passes"`
}

// ── Upstream service clients (simulated) ─────────────────────────────────────
// In production each function below becomes an HTTP/gRPC call to a separate
// microservice. The BFF layer calls them, aggregates/enriches the results, and
// returns a single shaped payload the UI can consume directly.

func upstreamGetSatellites() ([]Satellite, error) {
	// Real impl: return httpGet[[]Satellite](satelliteServiceURL + "/satellites")
	return satellites, nil
}

func upstreamGetGroundStations() ([]GroundStation, error) {
	// Real impl: return httpGet[[]GroundStation](groundServiceURL + "/stations")
	return groundStations, nil
}

func upstreamGetPasses() ([]Pass, error) {
	// Real impl: return httpGet[[]Pass](passServiceURL + "/passes")
	now := time.Now().UTC()
	store.mu.Lock()
	for i, p := range store.passes {
		if p.Status == "scheduled" || p.Status == "in_progress" {
			store.passes[i].Status = deriveStatus(now, p.AOS, p.LOS)
		}
	}
	snapshot := make([]Pass, len(store.passes))
	copy(snapshot, store.passes)
	store.mu.Unlock()
	return snapshot, nil
}

// enrichPass joins a single Pass against lookup maps and computes BFF fields.
func enrichPass(
	p Pass,
	satByID map[string]Satellite,
	gsByID map[string]GroundStation,
	now time.Time,
) EnrichedPass {
	return EnrichedPass{
		Pass:                p,
		SatelliteDetail:     satByID[p.SatelliteID],
		GroundStationDetail: gsByID[p.GroundStationID],
		TimeToAOSSec:        int64(p.AOS.Sub(now).Seconds()),
		DurationMin:         float64(p.DurationSec) / 60,
		IsActive:            p.Status == "in_progress",
		IsUpcoming:          p.Status == "scheduled",
	}
}

// ── BFF aggregation handlers ──────────────────────────────────────────────────

// bffDashboardHandler is the primary BFF endpoint used by the React app on
// initial load. It fans out to three upstream services in parallel (goroutines +
// channels), joins the results, and returns a single UI-optimised payload.
//
// GET /api/bff/dashboard
func bffDashboardHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	// ── Fan-out to upstream services (parallel) ────────────────────────────────
	type satResult struct {
		data []Satellite
		err  error
	}
	type gsResult struct {
		data []GroundStation
		err  error
	}
	type passResult struct {
		data []Pass
		err  error
	}

	satCh := make(chan satResult, 1)
	gsCh := make(chan gsResult, 1)
	passCh := make(chan passResult, 1)

	go func() { s, e := upstreamGetSatellites(); satCh <- satResult{s, e} }()
	go func() { g, e := upstreamGetGroundStations(); gsCh <- gsResult{g, e} }()
	go func() { p, e := upstreamGetPasses(); passCh <- passResult{p, e} }()

	sr := <-satCh
	gr := <-gsCh
	pr := <-passCh

	if sr.err != nil {
		writeError(w, http.StatusBadGateway, "upstream satellite service unavailable")
		return
	}
	if gr.err != nil {
		writeError(w, http.StatusBadGateway, "upstream ground-station service unavailable")
		return
	}
	if pr.err != nil {
		writeError(w, http.StatusBadGateway, "upstream pass service unavailable")
		return
	}

	// ── Build O(1) lookup maps ─────────────────────────────────────────────────
	satByID := make(map[string]Satellite, len(sr.data))
	for _, s := range sr.data {
		satByID[s.ID] = s
	}
	gsByID := make(map[string]GroundStation, len(gr.data))
	for _, g := range gr.data {
		gsByID[g.ID] = g
	}

	// ── Aggregate + enrich ────────────────────────────────────────────────────
	now := time.Now().UTC()
	horizon := now.Add(3 * time.Hour)

	var stats PassStats
	var activePasses, upcomingPasses []EnrichedPass

	for _, p := range pr.data {
		switch p.Status {
		case "scheduled":
			stats.Scheduled++
		case "in_progress":
			stats.InProgress++
		case "completed":
			stats.Completed++
		case "cancelled":
			stats.Cancelled++
		}
		stats.Total++

		ep := enrichPass(p, satByID, gsByID, now)
		switch {
		case ep.IsActive:
			activePasses = append(activePasses, ep)
		case ep.IsUpcoming && p.AOS.Before(horizon):
			upcomingPasses = append(upcomingPasses, ep)
		}
	}

	if activePasses == nil {
		activePasses = []EnrichedPass{}
	}
	if upcomingPasses == nil {
		upcomingPasses = []EnrichedPass{}
	}

	writeJSON(w, http.StatusOK, DashboardResponse{
		Satellites:     sr.data,
		GroundStations: gr.data,
		Stats:          stats,
		ActivePasses:   activePasses,
		UpcomingPasses: upcomingPasses,
		GeneratedAt:    now.Format(time.RFC3339),
	})
}

// bffUpcomingPassesHandler returns all scheduled/in-progress passes enriched
// with full satellite & ground-station detail and BFF-computed fields.
//
// GET /api/bff/passes/upcoming
func bffUpcomingPassesHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	sats, _ := upstreamGetSatellites()
	gs, _ := upstreamGetGroundStations()
	passes, _ := upstreamGetPasses()

	satByID := make(map[string]Satellite, len(sats))
	for _, s := range sats {
		satByID[s.ID] = s
	}
	gsByID := make(map[string]GroundStation, len(gs))
	for _, g := range gs {
		gsByID[g.ID] = g
	}

	now := time.Now().UTC()
	result := make([]EnrichedPass, 0)
	for _, p := range passes {
		if p.Status == "scheduled" || p.Status == "in_progress" {
			result = append(result, enrichPass(p, satByID, gsByID, now))
		}
	}
	writeJSON(w, http.StatusOK, result)
}

// bffTimelineHandler groups all passes by UTC calendar date for a
// timeline / calendar view in the UI.
//
// GET /api/bff/passes/timeline
func bffTimelineHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}

	sats, _ := upstreamGetSatellites()
	gs, _ := upstreamGetGroundStations()
	passes, _ := upstreamGetPasses()

	satByID := make(map[string]Satellite, len(sats))
	for _, s := range sats {
		satByID[s.ID] = s
	}
	gsByID := make(map[string]GroundStation, len(gs))
	for _, g := range gs {
		gsByID[g.ID] = g
	}

	now := time.Now().UTC()
	byDate := make(map[string][]EnrichedPass)
	var order []string
	seen := make(map[string]bool)

	for _, p := range passes {
		date := p.AOS.UTC().Format("2006-01-02")
		ep := enrichPass(p, satByID, gsByID, now)
		if !seen[date] {
			seen[date] = true
			order = append(order, date)
		}
		byDate[date] = append(byDate[date], ep)
	}

	timeline := make([]TimelineDay, 0, len(order))
	for _, date := range order {
		timeline = append(timeline, TimelineDay{Date: date, Passes: byDate[date]})
	}
	writeJSON(w, http.StatusOK, timeline)
}
