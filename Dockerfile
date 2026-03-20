# ── Stage 1: build React UI ───────────────────────────────────────────────────
FROM node:20-alpine AS ui-builder
WORKDIR /app/ui
COPY ui/package*.json ./
RUN npm ci
COPY ui/ ./
RUN npm run build

# ── Stage 2: build Go binary ──────────────────────────────────────────────────
FROM golang:1.22-alpine AS go-builder
WORKDIR /app
COPY go.mod ./
RUN go mod download
COPY *.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -o satellite-bff .

# ── Stage 3: minimal runtime image ───────────────────────────────────────────
FROM alpine:3.19
WORKDIR /app
COPY --from=go-builder /app/satellite-bff .
COPY --from=ui-builder /app/ui/dist ./ui/dist

EXPOSE 8080
CMD ["./satellite-bff"]
