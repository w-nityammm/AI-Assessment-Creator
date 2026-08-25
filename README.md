# ExamAI Assessment Creator

---

ExamAI is a modern, enterprise-ready ecosystem designed for educators and institutions. It automates the generation of highly-structured, syllabus-aligned exam papers complete with difficulty distributions, custom question types, and immediate print-ready PDF composition. By offloading resource-heavy generative tasks to a robust Redis-backed queue, the system guarantees low latency, real-time feedback, and high resilience under load.

---

## Core System Capabilities

- **Tailored Assessment Synthesis**: Generate multi-format academic papers by defining subject, topic depth, target grade, total marks, and granular question structures (e.g., Multiple Choice, Short Answers, Subjective Essays).
- **Asynchronous Execution Pipeline**: Keeps user interaction immediate and fluid by dispatching heavy generation jobs to a dedicated background task runner.
- **Self-Healing LLM Pipelines**: Protects the application boundary from unreliable AI outputs by utilizing strict structural validation coupled with active payload healing.
- **Real-Time Job Streaming**: Leverages WebSockets to push status transitions directly from the background processor to the client dashboard, with automatic polling fail-safes.
- **On-the-Fly PDF Rendering**: Compiles highly-polished, print-ready examination layouts (with an appended answer key) and streams them dynamically to the client without disk writes.

---

## Workspace Overview

This project is configured as a multi-workspace monorepo managed under a unified dependency tree. This ensures rapid builds, isolated development scopes, and absolute consistency between backend models and frontend components.

```
eduforge/
├── apps/
│   ├── api/          # Express.js REST Server & Asynchronous Job Consumer
│   └── web/          # Next.js 16 (App Router) User Dashboard
└── packages/
    └── shared/       # Shared TypeScript Contracts & Schema Definitions
```

### Workspace Directory Roles

*   **`packages/shared`**: The source of truth for the entire monorepo. It houses TypeScript interfaces and common utilities, ensuring that compile-time type verification is enforced across the API and Web workspaces.
*   **`apps/api`**: A resilient Express engine that handles REST endpoints, manages MongoDB integration, registers BullMQ jobs, and operates the active background consumer. It conditionally functions as both a light gateway and a worker thread.
*   **`apps/web`**: A modern Next.js client utilizing Zustand state synchronization, React Hook Form validations, and real-time Socket.IO client listeners to render a seamless creator wizard and monitoring console.

---

## Assessment Lifecycle: How It Works

```
┌─────────────────┐       POST /assignments       ┌─────────────────┐
│                 ├──────────────────────────────►│                 │
│  Next.js App    │                               │   Express API   │
│                 │◄──────────────────────────────┤  (MongoDB Sync) │
└────────┬────────┘         Socket.IO / Poll      └────────┬────────┘
         │                                                 │
         │ (Real-time Progress Updates)                    │ Dispatch Job
         │                                                 ▼
┌────────▼────────┐        Update DB & Socket     ┌─────────────────┐
│  Browser View   │◄──────────────────────────────┤  BullMQ Worker  │
│  (PDF Download) │                               │  (Groq / LLaMA) │
└─────────────────┘                               └─────────────────┘
```

1.  **Drafting & Dispatch**:
    The educator completes a multi-step wizard. Once submitted, the client sends a `POST` request to the API. The server writes a baseline document in MongoDB (flagged as `pending`), queues a task in Redis via BullMQ, and immediately responds with a success status to keep the UI unblocked.
2.  **Background Processing**:
    The worker picks up the job, updating the database status to `processing` and broadcasting a real-time event. The service compiles a tailored prompt incorporating parameters and calls the Groq SDK with high-speed inference models (such as `openai/gpt-oss-120b`).
3.  **Validation & Self-Healing**:
    The LLM response is processed through `jsonrepair` to resolve minor syntax issues (e.g. unescaped quotes or trailing commas) and validated against a strict Zod schema. If the output fails validation, the queue automatically triggers retries with exponential backoff.
4.  **Completion & Streamed Export**:
    Upon success, the assignment details are updated to `done` and broadcasted via WebSockets. The user can then fetch the dynamic PDF, which is compiled in-memory via PDFKit and streamed directly to the browser with print-optimized styling.

---

## Environmental Configurations

Configure these variables to establish communication between services, connect to databases, and initialize AI capabilities.

### Application Environment Variables (Root `.env` / `apps/api/.env`)

| Environment Variable | Required | Default Value | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | Optional | `4000` | Network port for the Express backend server. |
| `MONGO_URI` | **Required** | `mongodb://localhost:27017/eduforge` | Connection string for MongoDB persistence layer. |
| `REDIS_URL` | **Required** | `redis://localhost:6379` | Cache and BullMQ broker endpoint. |
| `GROQ_API_KEY` | **Required** | *None* | Authentication token for Groq inference engine. |
| `GROQ_MODEL` | Optional | `openai/gpt-oss-120b` | Groq model ID used for paper generation (`openai/gpt-oss-120b` or `openai/gpt-oss-20b`). |
| `CLIENT_URL` | Optional | `http://localhost:3000` | Frontend dashboard origin (critical for CORS & Socket.IO). |

### Dashboard Environment Variables (`apps/web/.env.local`)

| Environment Variable | Required | Default Value | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | **Required** | `http://localhost:4000` | Base URL used by the browser to connect to the Express API. |

---

## Setup & Development Runbook

Follow these steps to launch ExamAI in a local development environment.

### 1. System Requirements

Ensure you have the following installed on your machine:
- **Node.js** (v20.x or higher)
- **Docker** & **Docker Compose** (for running databases locally)
- A **Groq API Key** (register at [console.groq.com](https://console.groq.com))

### 2. Dependency Installation

Clone the repository and install the project-wide node modules from the root directory:

```bash
# Clone the repository
git clone https://github.com/your-username/eduforge.git
cd eduforge

# Install root, app, and package dependencies in one command
npm install
```

### 3. Database Infrastructure

Boot up MongoDB and Redis instantly using the pre-configured Docker Compose file:

```bash
docker compose up -d
```

### 4. Configuration Setup

Duplicate the environment template in the root directory and update it with your credentials:

```bash
# Windows PowerShell
copy .env.example .env

# macOS / Linux
cp .env.example .env
```

Open the newly created `.env` file and replace `replace_me` with your active **Groq API Key**.

### 5. Launching the Services

Start both the backend server and frontend client concurrently using root-level monorepo scripts:

```bash
# In Terminal 1: Spin up the API Gateway & BullMQ Job Worker
npm run dev:api

# In Terminal 2: Spin up the Next.js Web Dashboard
npm run dev:web
```

Once running, the applications will be accessible at:
*   **Web Dashboard**: `http://localhost:3000`
*   **Express API**: `http://localhost:4000`

---

## Reliability, Security & Architecture Protocols

### 1. Robust AI Handshake Pipeline

Artificial Intelligence outputs are treated as untrusted payloads. To ensure maximum system stability:
*   **JSON-Only Constraints**: The API calls Groq using JSON response formats, forcing the AI model to output compliant syntax.
*   **Syntax Healing**: If the JSON structure has minor anomalies, it passes through `jsonrepair` before parsing.
*   **Zod Schema Enforcement**: Pre-parsed data must strictly pass a granular Zod schema validation. Any malformed structure will instantly trigger a job retry.

### 2. Unified Data Contracts

By utilizing a monorepo setup, typescript schemas and database documents are not defined twice:
*   `packages/shared` exports standard interfaces for assignments, sections, and question items.
*   Any schema change in the shared package is instantly picked up during compilation by both the API and Web applications, eliminating runtime model mismatches.

### 3. Memory-Safe PDF Compositing

*   Exam papers are rendered dynamically via server-side layout streaming. PDFKit processes data in-memory and pipes the output stream directly into the HTTP response.
*   Zero temp files touch the hard disk, eliminating server clutter and mitigating local disk space depletion risks.
*   Filenames are strictly sanitized through regex boundaries to defend against header injection vulnerability exploits.

### 4. Resilient Job Queue Policies

*   BullMQ utilizes Redis to store jobs and manage queue state.
*   If an LLM API call fails due to rate limits or transient network dropouts, the worker retries the job up to three times using an exponential backoff strategy (1-second base delay).
*   Centralized error logging captures exact API failures and routes clean, sanitized error messages back to the client interface while keeping internal stack traces protected.
