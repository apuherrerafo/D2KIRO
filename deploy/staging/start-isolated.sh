#!/bin/sh
set -u
export LIVE_RADAR_PORT=3223
export LIVE_RADAR_DATA_DIR=/data/radar
supervise() {
  while :; do
    bun "$1"
    echo "Staging background service stopped; restarting"
    sleep 15
  done
}
supervise /app/internal/live-radar/server.mjs &
supervise /app/internal/live-signal/server.mjs &
exec bun run start --hostname 0.0.0.0 --port "${PORT:-3000}"
