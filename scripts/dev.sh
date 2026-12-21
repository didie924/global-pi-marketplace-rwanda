#!/usr/bin/env bash
set -e

PORT=5001 pnpm --dir artifacts/api-server dev &
API_PID=$!

PORT=5000 BASE_PATH=/ pnpm --dir artifacts/global-pi-marketplace dev -- --host 0.0.0.0 &
WEB_PID=$!

cleanup() {
  kill "$API_PID" "$WEB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

wait
