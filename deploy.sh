#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh  —  Build & deploy A2UI + Vertex AI app to Google Cloud Run
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

# ── Config ────────────────────────────────────────────────────────────────────
PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-your-gcp-project-id}"
REGION="${CLOUD_RUN_REGION:-us-central1}"          # Must match Vertex AI region
VERTEX_LOCATION="${VERTEX_LOCATION:-us-central1}"  # Where Gemini is available
SERVICE_NAME="a2ui-vertex-agent"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/a2ui/${SERVICE_NAME}"

echo "╔══════════════════════════════════════════════════════════════╗"
echo "║   A2UI + Vertex AI  →  Google Cloud Run                     ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  Project  : ${PROJECT_ID}"
echo "║  Region   : ${REGION}"
echo "║  Service  : ${SERVICE_NAME}"
echo "║  Image    : ${IMAGE}"
echo "╚══════════════════════════════════════════════════════════════╝"
echo ""

# ── Check prereqs ─────────────────────────────────────────────────────────────
command -v gcloud &>/dev/null || { echo "❌  gcloud CLI not found."; exit 1; }
command -v docker &>/dev/null || { echo "❌  Docker not found."; exit 1; }

# ── Auth & project ────────────────────────────────────────────────────────────
echo "▶  Setting project..."
gcloud config set project "${PROJECT_ID}" --quiet

echo "▶  Enabling required APIs..."
gcloud services enable \
  run.googleapis.com \
  aiplatform.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  --quiet

# ── Create Artifact Registry repo (idempotent) ────────────────────────────────
echo "▶  Creating Artifact Registry repository..."
gcloud artifacts repositories create a2ui \
  --repository-format=docker \
  --location="${REGION}" \
  --quiet 2>/dev/null || true

# ── Configure docker auth ─────────────────────────────────────────────────────
echo "▶  Configuring Docker auth..."
gcloud auth configure-docker "${REGION}-docker.pkg.dev" --quiet

# ── Build & push image ────────────────────────────────────────────────────────
echo "▶  Building Docker image (linux/amd64)..."
docker build --platform linux/amd64 -t "${IMAGE}:latest" .

echo "▶  Pushing to Artifact Registry..."
docker push "${IMAGE}:latest"

# ── Create service account with Vertex AI access ─────────────────────────────
SA_NAME="a2ui-agent-sa"
SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

echo "▶  Setting up service account..."
gcloud iam service-accounts create "${SA_NAME}" \
  --display-name="A2UI Vertex AI Agent SA" \
  --quiet 2>/dev/null || true

# Grant Vertex AI User role
gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/aiplatform.user" \
  --quiet

# ── Deploy to Cloud Run ───────────────────────────────────────────────────────
echo "▶  Deploying to Cloud Run..."
gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE}:latest" \
  --platform managed \
  --region "${REGION}" \
  --port 8080 \
  --allow-unauthenticated \
  --service-account "${SA_EMAIL}" \
  --min-instances 0 \
  --max-instances 10 \
  --cpu 1 \
  --memory 512Mi \
  --timeout 120s \
  --concurrency 80 \
  --set-env-vars "GOOGLE_CLOUD_PROJECT=${PROJECT_ID},VERTEX_LOCATION=${VERTEX_LOCATION},VERTEX_MODEL=gemini-2.0-flash-001" \
  --quiet

# ── Print URL ─────────────────────────────────────────────────────────────────
SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" \
  --platform managed \
  --region "${REGION}" \
  --format "value(status.url)")

echo ""
echo "╔══════════════════════════════════════════════════════════════╗"
echo "║  ✅  Deployment complete!                                    ║"
echo "╠══════════════════════════════════════════════════════════════╣"
echo "║  URL : ${SERVICE_URL}"
echo "║"
echo "║  Health: ${SERVICE_URL}/health"
echo "║  Config: ${SERVICE_URL}/config"
echo "╚══════════════════════════════════════════════════════════════╝"
