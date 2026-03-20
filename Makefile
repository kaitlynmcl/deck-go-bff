.PHONY: all dev dev-ui dev-api build build-ui build-go install clean

# ── Development ───────────────────────────────────────────────────────────────
# Run Go BFF and Vite dev server in parallel (requires two terminals or tmux).
# Preferred workflow:
#   terminal 1: make dev-api
#   terminal 2: make dev-ui

dev-api:
	go run ./main.go

dev-ui:
	cd ui && npm run dev

# ── Install ───────────────────────────────────────────────────────────────────

install:
	cd ui && npm install

# ── Production build ──────────────────────────────────────────────────────────
# 1. Build the React app into ui/dist
# 2. Build the Go binary (will serve ui/dist as static files)

build-ui:
	cd ui && npm run build

build-go: build-ui
	go build -o bin/satellite-bff ./main.go

build: build-go

# ── Run production build ──────────────────────────────────────────────────────

run: build
	./bin/satellite-bff

# ── Clean ─────────────────────────────────────────────────────────────────────

clean:
	rm -rf ui/dist bin/
