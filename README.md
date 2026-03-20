# Satellite Pass Tracker — deck-go-bff

A full-stack satellite ground-station pass scheduler built with a **Go BFF** (Backend for Frontend) and a **React + Tailwind** dashboard.

```
┌────────────────────────────────────────┐
│         React UI  (Vite / TS)          │   :5173 (dev) / :8080 (prod)
│  passes table · schedule modal · tabs  │
└───────────────┬────────────────────────┘
                │  /api/*
┌───────────────▼────────────────────────┐
│         Go BFF  (net/http)             │   :8080
│  /api/health · /api/satellites         │
│  /api/ground-stations · /api/passes    │
│  serves ui/dist as SPA (production)    │
└────────────────────────────────────────┘
```

## Quick start — development

```bash
# 1. Install Node dependencies
make install

# 2. Start the Go BFF (terminal 1)
make dev-api

# 3. Start the Vite dev server (terminal 2)
make dev-ui
#    → open http://localhost:5173
```

Vite proxies all `/api/*` requests to `http://localhost:8080` so hot-reload works without CORS issues.

## Production build

```bash
make build        # builds ui/dist then compiles Go binary to bin/satellite-bff
make run          # build + run — open http://localhost:8080
```

## API reference

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/satellites` | List all satellites |
| `GET` | `/api/ground-stations` | List all ground stations |
| `GET` | `/api/passes?satellite_id=&ground_station_id=&status=` | List passes (filterable) |
| `POST` | `/api/passes` | Schedule a new pass |
| `GET` | `/api/passes/:id` | Get a single pass |
| `PATCH` | `/api/passes/:id` | Update status / notes |
| `DELETE` | `/api/passes/:id` | Cancel a pass |

### Schedule request body (`POST /api/passes`)

```json
{
  "satellite_id": "sat-1",
  "ground_station_id": "gs-2",
  "aos": "2026-03-20T14:00:00Z",
  "los": "2026-03-20T14:12:00Z",
  "frequency_mhz": 137.620,
  "notes": "priority downlink"
}
```

## Project structure

```
deck-go-bff/
├── main.go                  # Go BFF — API handlers + static file server
├── go.mod
├── Makefile
└── ui/                      # React frontend
    ├── index.html
    ├── package.json
    ├── vite.config.ts        # dev proxy → :8080
    ├── tailwind.config.js
    └── src/
        ├── main.tsx
        ├── App.tsx           # root component, data-fetching, tabs
        ├── types.ts          # TypeScript models matching Go structs
        ├── api.ts            # fetch wrapper for all BFF endpoints
        └── components/
            ├── Header.tsx
            ├── StatsBar.tsx
            ├── PassesTable.tsx
            ├── StatusBadge.tsx
            ├── SchedulePassModal.tsx
            ├── SatellitesPanel.tsx
            └── GroundStationsPanel.tsx
```
