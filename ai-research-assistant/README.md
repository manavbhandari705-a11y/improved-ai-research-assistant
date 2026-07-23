# AI Research Assistant

A local, fully private AI research assistant that answers questions **only** from
documents you upload (PDF, DOCX, PPTX, XLSX, CSV, TXT), with page-level source
citations. Built with FastAPI, LangGraph, LangChain, Ollama (Llama 3), ChromaDB,
and a Claude-inspired React/TypeScript frontend.

## Architecture

```
User → FastAPI → LangGraph
                   START
                     ↓
            retrieve_documents (ChromaDB top-K search)
                     ↓
            generate_answer (Llama 3 via Ollama)
                     ↓
                    END
```

Exactly two LangGraph nodes. No reflection, no query rewriting, no reranker,
no multi-agent architecture — by design.

## Project Structure

```
ai-research-assistant/
├── backend/
│   ├── app/
│   │   ├── api/          # FastAPI routers (documents, chat)
│   │   ├── database/     # SQLite session + ChromaDB vector store
│   │   ├── graph/         # LangGraph state, nodes, graph assembly
│   │   ├── loaders/       # Per-file-type document loaders
│   │   ├── models/        # SQLAlchemy ORM models
│   │   ├── prompts/        # RAG prompt templates
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Business logic (ingestion, chat)
│   │   ├── utils/          # Hashing, validation, chunking
│   │   ├── config.py
│   │   └── main.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/    # Sidebar, ChatInput, MessageBubble, UploadPanel
│   │   ├── lib/             # API client, utils
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── Dockerfile
└── docker-compose.yml
```

## Option A — Run with Docker (recommended)

Requires Docker + Docker Compose installed.

```bash
docker compose up --build
```

Then pull the required Ollama models into the running container (first time only):

```bash
docker exec -it research-assistant-ollama ollama pull llama3
docker exec -it research-assistant-ollama ollama pull nomic-embed-text
```

Open the app:

- Frontend: http://localhost:5173
- Backend API docs: http://localhost:8000/docs

## Option B — Run locally without Docker

### Prerequisites

- Python 3.12+
- Node.js 20+
- [Ollama](https://ollama.com) installed and running locally

### 1. Pull the models

```bash
ollama pull llama3
ollama pull nomic-embed-text
```

### 2. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

Backend runs at http://localhost:8000 (docs at `/docs`).

### 3. Frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at http://localhost:5173 and proxies `/api` calls to the backend.

## Features

- Upload PDF, DOCX, PPTX, XLSX, CSV, TXT — multiple files at once
- SHA256-based duplicate detection (skips re-ingesting identical files)
- Persistent ChromaDB vector store
- Two-node LangGraph pipeline: retrieve → generate
- Streaming responses (Server-Sent Events) with live token rendering
- Source citations with file name + page/slide/sheet number
- Conversation memory per chat session
- Markdown rendering with syntax-highlighted code blocks
- Claude-inspired dark UI, fully responsive

## API Overview

| Method | Endpoint                          | Description                        |
|--------|------------------------------------|-------------------------------------|
| POST   | `/api/v1/documents/upload`         | Upload and ingest a document        |
| GET    | `/api/v1/documents`                | List all documents                  |
| GET    | `/api/v1/documents/{id}`           | Get one document                    |
| DELETE | `/api/v1/documents/{id}`           | Delete a document and its chunks    |
| POST   | `/api/v1/chat`                     | Ask a question (non-streaming)      |
| POST   | `/api/v1/chat/stream`              | Ask a question (SSE streaming)      |
| GET    | `/api/v1/chat/sessions`            | List chat sessions                  |
| GET    | `/api/v1/chat/sessions/{id}`       | Get session + full message history  |
| GET    | `/health`                          | Health check                        |

## Notes

- All models run 100% locally via Ollama — no external API calls, no data leaves
  your machine.
- The assistant is instructed to answer strictly from retrieved document context
  and to say so when the answer isn't in the uploaded documents.
