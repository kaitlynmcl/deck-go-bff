package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// ── Models ─────────────────────────────────────────────────────────────────────

type Satellite struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	NoradID     int     `json:"norad_id"`
	Type        string  `json:"type"` // LEO | MEO | GEO
	Description string  `json:"description"`
	AltitudeKm  float64 `json:"altitude_km"`
}

type GroundStation struct {
	ID        string  `json:"id"`
	Name      string  `json:"name"`
	Location  string  `json:"location"`
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
	Active    bool    `json:"active"`
}

type Pass struct {
	ID              string    `json:"id"`
	SatelliteID     string    `json:"satellite_id"`
	SatelliteName   string    `json:"satellite_name"`
	GroundStationID string    `json:"ground_station_id"`
	GroundStation   string    `json:"ground_station"`
	AOS             time.Time `json:"aos"`             // Acquisition of Signal
	LOS             time.Time `json:"los"`             // Loss of Signal
	MaxElevationDeg float64   `json:"max_elevation_deg"`
	FrequencyMHz    float64   `json:"frequency_mhz"`
	Status          string    `json:"status"` // scheduled | in_progress | completed | cancelled
	DurationSec     int       `json:"duration_sec"`
	Notes           string    `json:"notes"`
}

type ScheduleRequest struct {
	SatelliteID     string  `json:"satellite_id"`
	GroundStationID string  `json:"ground_station_id"`
	AOS             string  `json:"aos"` // RFC3339
	LOS             string  `json:"los"` // RFC3339
	FrequencyMHz    float64 `json:"frequency_mhz"`
	Notes           string  `json:"notes"`
}

type PatchRequest struct {
	Status string `json:"status"`
	Notes  string `json:"notes"`
}

// ── In-memory store ───────────────────────────────────────────────────────────

type Store struct {
	mu     sync.RWMutex
	passes []Pass
	nextID int
}

var store = &Store{nextID: 1}

// ── Static seed data ──────────────────────────────────────────────────────────

var satellites = []Satellite{
	{
		ID: "sat-1", Name: "ISS (ZARYA)", NoradID: 25544, Type: "LEO",
		Description: "International Space Station", AltitudeKm: 420,
	},
	{
		ID: "sat-2", Name: "Sentinel-1A", NoradID: 39634, Type: "LEO",
		Description: "ESA SAR Earth observation satellite", AltitudeKm: 693,
	},
	{
		ID: "sat-3", Name: "Landsat-9", NoradID: 49260, Type: "LEO",
		Description: "NASA/USGS land imaging satellite", AltitudeKm: 705,
	},
	{
		ID: "sat-4", Name: "NOAA-20", NoradID: 43013, Type: "LEO",
		Description: "NOAA polar-orbiting weather satellite", AltitudeKm: 833,
	},
	{
		ID: "sat-5", Name: "Terra", NoradID: 25994, Type: "LEO",
		Description: "NASA climate research satellite", AltitudeKm: 705,
	},
}

var groundStations = []GroundStation{
	{ID: "gs-1", Name: "Fairbanks", Location: "Fairbanks, AK, USA", Latitude: 64.8378, Longitude: -147.7164, Active: true},
	{ID: "gs-2", Name: "Svalbard", Location: "Svalbard, Norway", Latitude: 78.2297, Longitude: 15.3975, Active: true},
	{ID: "gs-3", Name: "McMurdo", Location: "McMurdo, Antarctica", Latitude: -77.8419, Longitude: 166.6863, Active: true},
	{ID: "gs-4", Name: "White Sands", Location: "White Sands, NM, USA", Latitude: 32.3790, Longitude: -106.4800, Active: true},
	{ID: "gs-5", Name: "Canberra DSS", Location: "Canberra, Australia", Latitude: -35.4014, Longitude: 148.9817, Active: false},
}

func seedPasses() {
	now := time.Now().UTC()

	type seedEntry struct {
		satIdx  int
		gsIdx   int
		offset  time.Duration
		elevDeg float64
		durMin  float64
	}

	entries := []seedEntry{
		{0, 0, -3 * time.Hour, 45.2, 12},
		{1, 1, -2*time.Hour - 30*time.Minute, 78.5, 14},
		{2, 2, -90 * time.Minute, 23.1, 8},
		{3, 3, -45 * time.Minute, 61.7, 11},
		{4, 0, -10 * time.Minute, 33.4, 9},
		{0, 1, -2 * time.Minute, 88.1, 15},
		{1, 2, 8 * time.Minute, 52.3, 10},
		{2, 3, 30 * time.Minute, 41.0, 11},
		{3, 0, 75 * time.Minute, 19.8, 7},
		{4, 1, 2*time.Hour + 15*time.Minute, 67.4, 12},
		{0, 2, 3*time.Hour + 30*time.Minute, 29.5, 9},
		{1, 3, 4 * time.Hour, 82.2, 14},
		{2, 0, 5*time.Hour + 45*time.Minute, 55.6, 11},
		{3, 1, 7 * time.Hour, 37.9, 8},
		{4, 2, 9 * time.Hour, 71.3, 13},
		{0, 3, 11 * time.Hour, 48.0, 10},
		{1, 0, 13*time.Hour + 20*time.Minute, 60.1, 12},
		{2, 1, 15 * time.Hour, 22.7, 7},
		{3, 2, 17*time.Hour + 10*time.Minute, 90.0, 15},
		{4, 3, 20 * time.Hour, 34.5, 9},
	}

	freqs := []float64{137.100, 137.620, 1575.42, 8025.0, 2247.5}

	store.mu.Lock()
	defer store.mu.Unlock()

	for i, e := range entries {
		sat := satellites[e.satIdx]
		gs := groundStations[e.gsIdx]
		aos := now.Add(e.offset)
		los := aos.Add(time.Duration(e.durMin * float64(time.Minute)))
		dur := int(los.Sub(aos).Seconds())

		p := Pass{
			ID:              fmt.Sprintf("pass-%03d", i+1),
			SatelliteID:     sat.ID,
			SatelliteName:   sat.Name,
			GroundStationID: gs.ID,
			GroundStation:   gs.Name,
			AOS:             aos,
			LOS:             los,
			MaxElevationDeg: e.elevDeg,
			FrequencyMHz:    freqs[e.satIdx%len(freqs)],
			DurationSec:     dur,
			Status:          deriveStatus(now, aos, los),
			Notes:           "",
		}
		store.passes = append(store.passes, p)
		store.nextID++
	}
}

func deriveStatus(now, aos, los time.Time) string {
	switch {
	case now.After(los):
		return "completed"
	case now.After(aos):
		return "in_progress"
	default:
		return "scheduled"
	}
}

// ── Helpers ───────────────────────────────────────────────────────────────────

func withCORS(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		h(w, r)
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("encode error: %v", err)
	}
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

func extractID(path, prefix string) string {
	trimmed := strings.TrimPrefix(path, prefix)
	return strings.Trim(trimmed, "/")
}

// ── Handlers: health ──────────────────────────────────────────────────────────

func healthHandler(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{
		"status":  "ok",
		"service": "satellite-bff",
		"time":    time.Now().UTC().Format(time.RFC3339),
	})
}

// ── Handlers: satellites ──────────────────────────────────────────────────────

func satellitesHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	writeJSON(w, http.StatusOK, satellites)
}

// ── Handlers: ground stations ─────────────────────────────────────────────────

func groundStationsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
		return
	}
	writeJSON(w, http.StatusOK, groundStations)
}

// ── Handlers: passes ──────────────────────────────────────────────────────────

func passesHandler(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		listPasses(w, r)
	case http.MethodPost:
		schedulePass(w, r)
	default:
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
	}
}

func passDetailHandler(w http.ResponseWriter, r *http.Request) {
	id := extractID(r.URL.Path, "/api/passes/")
	if id == "" {
		writeError(w, http.StatusBadRequest, "missing pass id")
		return
	}
	switch r.Method {
	case http.MethodGet:
		getPass(w, id)
	case http.MethodPatch:
		updatePass(w, r, id)
	case http.MethodDelete:
		cancelPass(w, id)
	default:
		writeError(w, http.StatusMethodNotAllowed, "method not allowed")
	}
}

func listPasses(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	satID := q.Get("satellite_id")
	gsID := q.Get("ground_station_id")
	status := q.Get("status")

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

	var result []Pass
	for _, p := range snapshot {
		if satID != "" && p.SatelliteID != satID {
			continue
		}
		if gsID != "" && p.GroundStationID != gsID {
			continue
		}
		if status != "" && p.Status != status {
			continue
		}
		result = append(result, p)
	}
	if result == nil {
		result = []Pass{}
	}
	writeJSON(w, http.StatusOK, result)
}

func getPass(w http.ResponseWriter, id string) {
	store.mu.RLock()
	defer store.mu.RUnlock()
	for _, p := range store.passes {
		if p.ID == id {
			writeJSON(w, http.StatusOK, p)
			return
		}
	}
	writeError(w, http.StatusNotFound, "pass not found")
}

func schedulePass(w http.ResponseWriter, r *http.Request) {
	var req ScheduleRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	aos, err := time.Parse(time.RFC3339, req.AOS)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid aos format, use RFC3339")
		return
	}
	los, err := time.Parse(time.RFC3339, req.LOS)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid los format, use RFC3339")
		return
	}
	if !los.After(aos) {
		writeError(w, http.StatusBadRequest, "los must be after aos")
		return
	}

	satName := ""
	for _, s := range satellites {
		if s.ID == req.SatelliteID {
			satName = s.Name
			break
		}
	}
	if satName == "" {
		writeError(w, http.StatusBadRequest, "satellite_id not found")
		return
	}

	gsName := ""
	for _, g := range groundStations {
		if g.ID == req.GroundStationID {
			gsName = g.Name
			break
		}
	}
	if gsName == "" {
		writeError(w, http.StatusBadRequest, "ground_station_id not found")
		return
	}

	store.mu.Lock()
	id := fmt.Sprintf("pass-%03d", store.nextID)
	store.nextID++
	p := Pass{
		ID:              id,
		SatelliteID:     req.SatelliteID,
		SatelliteName:   satName,
		GroundStationID: req.GroundStationID,
		GroundStation:   gsName,
		AOS:             aos.UTC(),
		LOS:             los.UTC(),
		MaxElevationDeg: 0,
		FrequencyMHz:    req.FrequencyMHz,
		DurationSec:     int(los.Sub(aos).Seconds()),
		Status:          "scheduled",
		Notes:           req.Notes,
	}
	store.passes = append(store.passes, p)
	store.mu.Unlock()

	writeJSON(w, http.StatusCreated, p)
}

func updatePass(w http.ResponseWriter, r *http.Request, id string) {
	var req PatchRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	validStatuses := map[string]bool{
		"scheduled": true, "in_progress": true, "completed": true, "cancelled": true,
	}
	if req.Status != "" && !validStatuses[req.Status] {
		writeError(w, http.StatusBadRequest, "invalid status")
		return
	}

	store.mu.Lock()
	defer store.mu.Unlock()
	for i, p := range store.passes {
		if p.ID == id {
			if req.Status != "" {
				store.passes[i].Status = req.Status
			}
			if req.Notes != "" {
				store.passes[i].Notes = req.Notes
			}
			writeJSON(w, http.StatusOK, store.passes[i])
			return
		}
	}
	writeError(w, http.StatusNotFound, "pass not found")
}

func cancelPass(w http.ResponseWriter, id string) {
	store.mu.Lock()
	defer store.mu.Unlock()
	for i, p := range store.passes {
		if p.ID == id {
			store.passes[i].Status = "cancelled"
			writeJSON(w, http.StatusOK, store.passes[i])
			return
		}
	}
	writeError(w, http.StatusNotFound, "pass not found")
}

// ── Static file serving (SPA) ─────────────────────────────────────────────────

// spaHandler serves the React build from ui/dist and falls back to index.html
// for all non-asset routes so client-side routing works correctly.
type spaHandler struct {
	staticPath string
	indexPath  string
}

func (h spaHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	path := filepath.Join(h.staticPath, filepath.Clean("/"+r.URL.Path))

	// If the file exists on disk, serve it directly.
	_, err := os.Stat(path)
	if os.IsNotExist(err) {
		// Fall back to index.html for SPA routing.
		http.ServeFile(w, r, filepath.Join(h.staticPath, h.indexPath))
		return
	}
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	http.FileServer(http.Dir(h.staticPath)).ServeHTTP(w, r)
}

// ── Router ────────────────────────────────────────────────────────────────────

func router() http.Handler {
	mux := http.NewServeMux()

	// API routes
	mux.HandleFunc("/api/health", withCORS(healthHandler))
	mux.HandleFunc("/api/satellites", withCORS(satellitesHandler))
	mux.HandleFunc("/api/ground-stations", withCORS(groundStationsHandler))
	mux.HandleFunc("/api/passes", withCORS(passesHandler))
	mux.HandleFunc("/api/passes/", withCORS(passDetailHandler))

	// BFF aggregation routes
	mux.HandleFunc("/api/bff/dashboard", withCORS(bffDashboardHandler))
	mux.HandleFunc("/api/bff/passes/upcoming", withCORS(bffUpcomingPassesHandler))
	mux.HandleFunc("/api/bff/passes/timeline", withCORS(bffTimelineHandler))

	// Serve React SPA from ui/dist (populated after `make build-ui`)
	spa := spaHandler{staticPath: "ui/dist", indexPath: "index.html"}
	mux.Handle("/", spa)

	return mux
}

func main() {
	seedPasses()

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Satellite BFF listening on :%s", port)
	log.Printf("  API:  http://localhost:%s/api", port)
	log.Printf("  UI:   http://localhost:%s  (run `make build-ui` first)", port)
	log.Println("  Dev:  cd ui && npm run dev   (Vite proxy on :5173)")
	if err := http.ListenAndServe(":"+port, router()); err != nil {
		log.Fatal(err)
	}
}
