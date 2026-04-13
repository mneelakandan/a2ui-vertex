# A2UI + Vertex AI — Cloud Run Sample

A full-stack application that connects **Google A2UI** (Agent-to-UI protocol) with **Vertex AI (Gemini)** — letting the AI agent generate dynamic, native React interfaces from natural language conversation.

```
User types a request
      ↓
React Chat UI  →  POST /chat  →  FastAPI (Python)
                                       ↓
                              Vertex AI Gemini
                              generates A2UI JSON
                                       ↓
React A2UI Renderer  ←  A2UI messages  ←  FastAPI
renders native components
```

## What makes this different

Traditional chatbots respond with **text**. This app lets Vertex AI respond with a **native UI** — a date picker, a form, a dashboard, a settings panel — generated on the fly from the conversation context, rendered securely with no `eval()` or iframes.

## Project Structure

```
a2ui-vertex/
├── backend/
│   ├── main.py              # FastAPI server + Vertex AI Gemini integration
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.jsx          # Chat interface + surface canvas
│   │   ├── lib/engine.js    # A2UI core: DataModel, SurfaceManager, Processor
│   │   ├── hooks/useA2UI.jsx # React context + Vertex AI API calls
│   │   └── components/
│   │       └── Renderer.jsx # 14 A2UI → React component mappings
│   ├── index.html
│   ├── vite.config.js       # Proxies /chat → backend in dev
│   └── package.json
├── Dockerfile               # Multi-stage: Node (React build) → Python (FastAPI)
├── cloudbuild.yaml          # Google Cloud Build CI/CD
├── deploy.sh                # One-command Cloud Run deploy
├── dev.sh                   # Local development runner
└── README.md
```

## Prerequisites

| Tool | Install |
|------|---------|
| Node.js 18+ | https://nodejs.org |
| Python 3.11+ | https://python.org |
| Google Cloud SDK | https://cloud.google.com/sdk/docs/install |
| Docker | https://docker.com |
| GCP project with billing | https://console.cloud.google.com |

Required GCP APIs:
- Vertex AI API (`aiplatform.googleapis.com`)
- Cloud Run API (`run.googleapis.com`)
- Artifact Registry API (`artifactregistry.googleapis.com`)

## Local Development

### 1. Set your GCP project

```bash
export GOOGLE_CLOUD_PROJECT=your-project-id
gcloud config set project your-project-id
```

### 2. Authenticate with Google Cloud

```bash
# Application Default Credentials for local dev
gcloud auth application-default login
```

### 3. Run everything with one script

```bash
chmod +x dev.sh
./dev.sh
```

This starts:
- **Backend**: FastAPI on http://localhost:8080
- **Frontend**: Vite dev server on http://localhost:5173 (proxies `/chat` to backend)

### 4. Manual start (alternative)

```bash
# Terminal 1 — Backend
cd backend
pip install -r requirements.txt
GOOGLE_CLOUD_PROJECT=your-project-id uvicorn main:app --reload --port 8080

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** and start chatting!

## How the A2UI + Vertex AI integration works

### Backend (`backend/main.py`)

The FastAPI server receives user messages and passes them to Gemini with an A2UI-aware system prompt:

```python
import vertexai
from vertexai.generative_models import GenerativeModel, GenerationConfig

vertexai.init(project=PROJECT_ID, location=LOCATION)

model = GenerativeModel(
    model_name="gemini-2.0-flash-001",
    system_instruction=A2UI_SYSTEM_PROMPT,   # Teaches Gemini to output A2UI JSON
    generation_config=GenerationConfig(
        temperature=0.4,
        response_mime_type="application/json",  # Forces valid JSON output
    ),
)
response = model.generate_content(user_message)
# response.text → A2UI JSON with createSurface, updateComponents, setRoot
```

The system prompt instructs Gemini to always respond with valid A2UI v0.9 JSON containing a component tree.

### Frontend A2UI Engine (`frontend/src/lib/engine.js`)

Three classes implement the A2UI spec client-side:

```js
// DataModel — path-based reactive store
const dm = new A2UIDataModel();
dm.update('booking', '/reservation/date', '2026-04-15');
dm.get('booking', '/reservation/date'); // '2026-04-15'

// SurfaceManager — tracks component trees per surface
const sm = new A2UISurfaceManager();
sm.create('booking', catalogId);
sm.updateComponents('booking', components);
sm.setRoot('booking', 'root-column');

// Processor — handles incoming A2UI message stream
const proc = new A2UIProcessor(sm, dm);
proc.processAll(agentMessages);  // processes createSurface, updateComponents, setRoot, updateDataModel
```

### React Renderer (`frontend/src/components/Renderer.jsx`)

Maps A2UI component types to native React components:

```jsx
const map = {
  Text: A2Text, Button: A2Button, TextField: A2TextField,
  DateTimeInput: A2DateTime, Card: A2Card, Row: A2Row,
  Column: A2Column, Select: A2Select, Badge: A2Badge,
  Checkbox: A2Checkbox, Slider: A2Slider, List: A2List, ...
};
```

## Deploy to Cloud Run

### One-command deploy

```bash
export GOOGLE_CLOUD_PROJECT=your-project-id
chmod +x deploy.sh
./deploy.sh
```

This automatically:
1. Enables required GCP APIs
2. Creates an Artifact Registry repository
3. Builds the multi-stage Docker image (React → FastAPI)
4. Creates a service account with Vertex AI access
5. Deploys to Cloud Run with environment variables set

### Manual deploy

```bash
# Build image
docker build --platform linux/amd64 \
  -t us-central1-docker.pkg.dev/YOUR_PROJECT/a2ui/a2ui-vertex-agent .

# Push
gcloud auth configure-docker us-central1-docker.pkg.dev
docker push us-central1-docker.pkg.dev/YOUR_PROJECT/a2ui/a2ui-vertex-agent

# Deploy
gcloud run deploy a2ui-vertex-agent \
  --image us-central1-docker.pkg.dev/YOUR_PROJECT/a2ui/a2ui-vertex-agent \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GOOGLE_CLOUD_PROJECT=YOUR_PROJECT,VERTEX_LOCATION=us-central1
```

### CI/CD with Cloud Build

```bash
# Submit a one-off build
gcloud builds submit --config=cloudbuild.yaml .

# Or create a trigger on git push to main
gcloud beta builds triggers create github \
  --repo-name=a2ui-vertex \
  --repo-owner=YOUR_ORG \
  --branch-pattern=^main$ \
  --build-config=cloudbuild.yaml
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `GOOGLE_CLOUD_PROJECT` | `your-gcp-project-id` | GCP project ID |
| `VERTEX_LOCATION` | `us-central1` | Vertex AI region |
| `VERTEX_MODEL` | `gemini-2.0-flash-001` | Gemini model to use |
| `PORT` | `8080` | Server port (set by Cloud Run) |

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/config` | Current model/project config |
| `POST` | `/chat` | Send message → get A2UI response |
| `POST` | `/action` | Submit a button action from the UI |
| `GET` | `/*` | Serves React SPA (production) |

### Chat request example

```bash
curl -X POST https://YOUR_SERVICE_URL/chat \
  -H 'Content-Type: application/json' \
  -d '{
    "message": "Create a feedback form with rating and comments",
    "history": []
  }'
```

Response:
```json
{
  "text": "Here is a feedback form with a star rating and comments field.",
  "surface_id": "feedback",
  "messages": [
    {"version": "v0.9", "createSurface": {"surfaceId": "feedback", "catalogId": "..."}},
    {"version": "v0.9", "updateComponents": {"surfaceId": "feedback", "components": [...]}},
    {"version": "v0.9", "setRoot": {"surfaceId": "feedback", "componentId": "root"}},
    {"version": "v0.9", "updateDataModel": {"surfaceId": "feedback", "path": "/data", "value": {}}}
  ]
}
```

## A2UI Component Reference

| Component | A2UI Type | Key Props |
|-----------|-----------|-----------|
| Heading/paragraph | `Text` | `text`, `usageHint: h1\|h2\|body\|label` |
| Clickable | `Button` | `label`, `action.name`, `variant` |
| Text input | `TextField` | `label`, `placeholder`, `value.path` |
| Date/time picker | `DateTimeInput` | `label`, `enableDate`, `enableTime`, `value.path` |
| Dropdown | `Select` | `label`, `options[]`, `value.path` |
| Toggle | `Checkbox` | `label`, `value.path` |
| Numeric range | `Slider` | `label`, `min`, `max`, `value.path` |
| Container | `Card` | `children[]`, `elevation` |
| Horizontal layout | `Row` | `children[]`, `gap` |
| Vertical layout | `Column` | `children[]`, `gap` |
| Status pill | `Badge` | `label`, `color` |
| Bulleted items | `List` | `items[]` |
| Separator | `Divider` | — |

## References

- [A2UI Official Site](https://a2ui.org)
- [GitHub: google/A2UI](https://github.com/google/A2UI)
- [Vertex AI Generative Models](https://cloud.google.com/vertex-ai/generative-ai/docs)
- [Google ADK with A2UI](https://developers.google.com/workspace/add-ons/chat/quickstart-a2ui-agent)
- [Cloud Run Documentation](https://cloud.google.com/run/docs)

## License

Apache 2.0
