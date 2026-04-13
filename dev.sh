#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# dev.sh  —  Run A2UI + Vertex AI locally for development
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

export GOOGLE_CLOUD_PROJECT="${GOOGLE_CLOUD_PROJECT:-your-gcp-project-id}"
export VERTEX_LOCATION="${VERTEX_LOCATION:-us-central1}"
export VERTEX_MODEL="${VERTEX_MODEL:-gemini-2.0-flash-001}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║   A2UI + Vertex AI  —  Local Dev                            ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Project  : ${GOOGLE_CLOUD_PROJECT}"
echo "║  Model    : ${VERTEX_MODEL}"
echo "║  Backend  : http://localhost:8080"
echo "║  Frontend : http://localhost:5173"
echo "╚══════════════════════════════════════════════════════════════╝"

# Make sure we have ADC (Application Default Credentials)
if ! gcloud auth application-default print-access-token &>/dev/null 2>&1; then
  echo ""
  echo "⚠️  No Application Default Credentials found. Running:"
  echo "    gcloud auth application-default login"
  gcloud auth application-default login
fi

# ── Start backend ─────────────────────────────────────────────────────────────
echo ""
echo "▶  Starting FastAPI backend on :8080 ..."
cd backend
pip install -r requirements.txt -q
uvicorn main:app --host 0.0.0.0 --port 8080 --reload &
BACKEND_PID=$!
cd ..

# ── Start frontend dev server ─────────────────────────────────────────────────
echo "▶  Starting Vite frontend on :5173 ..."
cd frontend
npm install -q
npm run dev &
FRONTEND_PID=$!
cd ..

# ── Cleanup on exit ───────────────────────────────────────────────────────────
cleanup() {
  echo ""
  echo "▶  Stopping servers..."
  kill $BACKEND_PID $FRONTEND_PID 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo ""
echo "✅  Both servers running. Open http://localhost:5173"
echo "    Press Ctrl+C to stop."
wait
