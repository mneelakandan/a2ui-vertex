"""
A2UI + Vertex AI Agent Backend
────────────────────────────────────────────────────────────────────────────────
FastAPI server that uses Vertex AI (Gemini) to generate A2UI JSON responses.
The agent understands user intent and returns an A2UI surface payload that the
React frontend renders natively — no arbitrary code execution.

Architecture:
  User → React UI → POST /chat → Vertex AI (Gemini) → A2UI JSON → React renderer
"""

from __future__ import annotations

import json
import logging
import os
import re
from typing import Any

import vertexai
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from vertexai.generative_models import GenerativeModel, GenerationConfig, Content, Part

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")
log = logging.getLogger("a2ui-agent")

# ── Config ────────────────────────────────────────────────────────────────────
PROJECT_ID  = os.environ.get("GOOGLE_CLOUD_PROJECT", "your-gcp-project-id")
LOCATION    = os.environ.get("VERTEX_LOCATION", "us-central1")
MODEL_ID    = os.environ.get("VERTEX_MODEL", "gemini-2.0-flash-001")

vertexai.init(project=PROJECT_ID, location=LOCATION)

# ── A2UI System Prompt ────────────────────────────────────────────────────────
A2UI_SYSTEM_PROMPT = """
You are an A2UI agent. Your job is to understand user requests and respond with
A2UI v0.9 JSON messages that a React client will render as a native UI.

RULES:
1. Always respond with a JSON object containing a "messages" array of A2UI messages.
2. Every response must create a surface and set a root component.
3. Use only these component types: Text, Button, TextField, DateTimeInput, Card,
   Row, Column, Divider, Badge, Select, Checkbox, Slider, List.
4. Keep component IDs short and descriptive (e.g. "title", "submit-btn").
5. Use usageHint: "h1"|"h2"|"h3"|"label"|"body"|"caption" for Text.
6. Button variants: "primary"|"secondary"|"ghost"|"danger".
7. Badge colors: "default"|"success"|"warning"|"error"|"info".
8. Also include a "text" field with a plain-text summary of what you're showing.

RESPONSE FORMAT (valid JSON, no markdown fences):
{
  "text": "Plain text description of what this UI shows",
  "surfaceId": "main",
  "messages": [
    {"version":"v0.9","createSurface":{"surfaceId":"main","catalogId":"https://a2ui.org/specification/v0_9/basic_catalog.json"}},
    {"version":"v0.9","updateComponents":{"surfaceId":"main","components":[...]}},
    {"version":"v0.9","setRoot":{"surfaceId":"main","componentId":"root"}},
    {"version":"v0.9","updateDataModel":{"surfaceId":"main","path":"/data","value":{...}}}
  ]
}

EXAMPLE — user asks to book a restaurant:
{
  "text": "Here is a reservation form for your restaurant booking.",
  "surfaceId": "booking",
  "messages": [
    {"version":"v0.9","createSurface":{"surfaceId":"booking","catalogId":"https://a2ui.org/specification/v0_9/basic_catalog.json"}},
    {"version":"v0.9","updateComponents":{"surfaceId":"booking","components":[
      {"id":"title","component":{"Text":{"text":{"literalString":"Book a Table"},"usageHint":"h1"}}},
      {"id":"date","component":{"DateTimeInput":{"label":{"literalString":"Date & Time"},"value":{"path":"/booking/datetime"},"enableDate":true,"enableTime":true}}},
      {"id":"guests","component":{"Select":{"label":{"literalString":"Party Size"},"value":{"path":"/booking/guests"},"options":[{"value":"2","label":"2 people"},{"value":"4","label":"4 people"}]}}},
      {"id":"confirm-label","component":{"Text":{"text":{"literalString":"Confirm"}}}},
      {"id":"confirm","component":{"Button":{"child":"confirm-label","action":{"name":"confirm_booking"},"variant":"primary"}}},
      {"id":"root","component":{"Column":{"children":["title","date","guests","confirm"],"gap":4}}}
    ]}},
    {"version":"v0.9","setRoot":{"surfaceId":"booking","componentId":"root"}},
    {"version":"v0.9","updateDataModel":{"surfaceId":"booking","path":"/booking","value":{"datetime":"","guests":"2"}}}
  ]
}

Now respond to the user's message following this format exactly.
"""

# ── Pydantic models ───────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str        # "user" | "agent"
    content: str

class ChatRequest(BaseModel):
    message: str
    history: list[Message] = []

class ActionRequest(BaseModel):
    action_name: str
    surface_id: str
    data: dict[str, Any] = {}

class ChatResponse(BaseModel):
    text: str
    surface_id: str
    messages: list[dict[str, Any]]
    raw_response: str | None = None

# ── FastAPI app ───────────────────────────────────────────────────────────────

app = FastAPI(
    title="A2UI Vertex AI Agent",
    description="Agent that generates A2UI JSON powered by Vertex AI Gemini",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Gemini client (lazy init) ─────────────────────────────────────────────────

def get_model() -> GenerativeModel:
    return GenerativeModel(
        model_name=MODEL_ID,
        system_instruction=A2UI_SYSTEM_PROMPT,
        generation_config=GenerationConfig(
            temperature=0.4,
            max_output_tokens=4096,
            response_mime_type="application/json",
        ),
    )

def history_to_contents(history: list[Message]) -> list[Content]:
    contents = []
    for msg in history:
        role = "user" if msg.role == "user" else "model"
        contents.append(Content(role=role, parts=[Part.from_text(msg.content)]))
    return contents

def extract_json(raw: str) -> dict:
    """Strip any markdown fences and parse JSON."""
    cleaned = re.sub(r"```(?:json)?", "", raw).strip().rstrip("`").strip()
    return json.loads(cleaned)

def fallback_response(user_message: str, error: str) -> dict:
    """Return a simple A2UI error surface when Gemini fails."""
    sid = "error"
    return {
        "text": f"I encountered an issue: {error}",
        "surfaceId": sid,
        "messages": [
            {"version": "v0.9", "createSurface": {"surfaceId": sid, "catalogId": "https://a2ui.org/specification/v0_9/basic_catalog.json"}},
            {"version": "v0.9", "updateComponents": {"surfaceId": sid, "components": [
                {"id": "title", "component": {"Text": {"text": {"literalString": "Agent Error"}, "usageHint": "h2"}}},
                {"id": "msg", "component": {"Text": {"text": {"literalString": str(error)}, "usageHint": "body"}}},
                {"id": "badge", "component": {"Badge": {"label": {"literalString": "Check Vertex AI config"}, "color": "error"}}},
                {"id": "retry-label", "component": {"Text": {"text": {"literalString": "Try again"}}}},
                {"id": "retry", "component": {"Button": {"child": "retry-label", "action": {"name": "retry"}, "variant": "secondary"}}},
                {"id": "root", "component": {"Column": {"children": ["title", "msg", "badge", "retry"], "gap": 4}}},
            ]}},
            {"version": "v0.9", "setRoot": {"surfaceId": sid, "componentId": "root"}},
        ],
    }

# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "ok", "model": MODEL_ID, "project": PROJECT_ID}

@app.get("/config")
async def config():
    return {"project": PROJECT_ID, "location": LOCATION, "model": MODEL_ID}

@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    log.info("Chat request: %s", req.message[:120])
    try:
        model = get_model()
        history_contents = history_to_contents(req.history)

        # Build conversation: history + new user message
        all_contents = history_contents + [
            Content(role="user", parts=[Part.from_text(req.message)])
        ]

        response = model.generate_content(all_contents)
        raw = response.text
        log.info("Gemini raw response length: %d chars", len(raw))

        parsed = extract_json(raw)

        return ChatResponse(
            text=parsed.get("text", "Here is your generated UI."),
            surface_id=parsed.get("surfaceId", "main"),
            messages=parsed.get("messages", []),
            raw_response=raw,
        )

    except json.JSONDecodeError as e:
        log.warning("JSON parse error: %s", e)
        fb = fallback_response(req.message, f"JSON parse error: {e}")
        return ChatResponse(**fb)

    except Exception as e:
        log.error("Vertex AI error: %s", e, exc_info=True)
        fb = fallback_response(req.message, str(e))
        return ChatResponse(**fb)

@app.post("/action")
async def handle_action(req: ActionRequest):
    """
    Receives a user action (button click) from the frontend.
    In a real system this would update agent state or trigger a backend workflow.
    """
    log.info("Action received: %s on %s | data: %s", req.action_name, req.surface_id, req.data)
    return {
        "status": "received",
        "action": req.action_name,
        "surface_id": req.surface_id,
        "message": f"Action '{req.action_name}' processed successfully.",
    }

# ── Serve React frontend (production) ────────────────────────────────────────
# When running in Cloud Run, the built frontend is in /app/static
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
if os.path.isdir(STATIC_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(STATIC_DIR, "assets")), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        index = os.path.join(STATIC_DIR, "index.html")
        if os.path.isfile(index):
            return FileResponse(index)
        raise HTTPException(status_code=404, detail="Frontend not found")
