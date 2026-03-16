# ADK.Build — The Vercel for AI Agents

![Status](https://img.shields.io/badge/status-archived-lightgrey)
![Built](https://img.shields.io/badge/built-2025-blue)
![Stack](https://img.shields.io/badge/stack-Google%20ADK%20%7C%20Vertex%20AI%20%7C%20Next.js%20%7C%20Terraform-informational)

> **What if deploying a production-ready AI agent was as simple as filling out a form?**

ADK.Build was a full-stack SaaS platform I built around Google's Agent Development Kit (ADK). The core idea: abstract away every hard part of AI agent development — tool integration, OAuth, packaging, cloud deployment — into a clean UI anyone could use.

You supply a name, a system prompt, and pick the tools you want. ADK.Build handles the rest.

---

## The Problem It Solved

Google ADK gives you powerful primitives for building AI agents. But to go from "idea" to "running agent with real tools on real infrastructure," a developer would need to:

- Write Python that wires up the ADK framework correctly
- Understand Vertex AI Agent Engine and how to deploy to it
- Handle GCP IAM, service accounts, and Cloud Run configs
- Integrate each SaaS tool individually, managing separate OAuth flows per tool
- Package everything into a deployable artifact
- Set up cloud infrastructure to host and route to the agent

That's a lot of overhead before the agent does a single useful thing.

ADK.Build collapsed all of that into a guided UI flow.

---

## How It Worked — The User Journey

### 1. Configure Your Agent
Fill out a simple form: agent name, system prompt, and model selection. No boilerplate. No framework knowledge required.

### 2. Pick Your Tools — The Carousel
This is where it got interesting. ADK.Build surfaced **250+ SaaS integrations** through a visual tool carousel powered by [Composio](https://composio.dev). GitHub, Notion, Google Calendar, Slack, Linear, Gmail — pick whatever your agent needs.

Selecting a tool triggered an OAuth flow. The user authenticated once, and ADK.Build silently captured and **baked that authentication directly into the generated agent**. No post-setup. No config files to manage. The agent arrived pre-authorized and ready to use its tools from day one.

### 3. Choose Your Path

This is where ADK.Build diverged from a typical "deploy to our cloud" SaaS. Two options:

---

#### Path A — Download as ZIP (Local / Self-Hosted)

The generated package was a clean, runnable Python project. It stayed as close to vanilla Google ADK as possible — the framework's structure was preserved, just configured and pre-wired for you. Your agent, your machine, your infrastructure.

This was important to me architecturally. A lot of AI tooling wraps your logic so heavily that portability becomes an afterthought. ADK.Build didn't do that. You could take the ZIP, run it locally, and never depend on my infrastructure again. That was a feature, not a compromise.

#### Path B — Deploy to ADK.Build Cloud

Click **Deploy**. Within ~60 seconds:

1. The `GeneratorService` packaged the agent and uploaded it to Google Cloud Storage
2. The `DeploymentService` created a deployment record in Firestore and queued a Cloud Task
3. The `BuildWorker` picked up the task, injected the ADK runtime wrapper, and deployed the agent to **Vertex AI Agent Engine**
4. The `ProxyService` registered the live endpoint and made it accessible under my domain: `agent.adk.build/{org}/{agent-name}`

The user got a live, publicly addressable agent URL — no GCP account, no CLI, no Terraform. Just a URL.

---

## Architecture

```
                         ┌─────────────────────────────┐
                         │        ADK.Build Frontend       │
                         │  Next.js 15 + Tailwind + Clerk  │
                         │  (BFF — Server-side IAP proxy)  │
                         └────────────┬────────────────────┘
                                      │ HTTPS
                         ┌────────────▼────────────────────┐
                         │       Global HTTPS Load Balancer  │
                         │   (GCP — unified SAN SSL cert)    │
                         └──────┬───────────────┬───────────┘
                                │               │
               api.adk.build    │               │  agent.adk.build
                         ┌──────▼──────┐ ┌──────▼──────┐
                         │  Generator  │ │    Proxy    │
                         │  Service    │ │   Service   │
                         └──────┬──────┘ └──────┬──────┘
                                │               │
                   ┌────────────▼──┐      ┌─────▼──────────────┐
                   │  Deployment   │      │   Vertex AI Agent   │
                   │   Service     │      │       Engine        │
                   └──────┬────────┘      └─────────────────────┘
                          │ Cloud Tasks
                   ┌──────▼────────┐
                   │  BuildWorker  │
                   │  (GCS → VAI) │
                   └───────────────┘

                   ┌───────────────────────┐
                   │   Composio Service    │
                   │  OAuth + MCP bridge   │
                   │  250+ SaaS tools      │
                   └───────────────────────┘
```

### The Four Backend Microservices (CQRS Pattern)

The backend followed **CQRS (Command Query Responsibility Segregation)** — reads and writes handled by separate, independently scalable services.

| Service | Role | Description |
|---|---|---|
| **GeneratorService** | Command | Takes agent spec + tool config, generates Python package, uploads to GCS |
| **DeploymentService** | Command | Receives deploy requests, writes to Firestore, enqueues Cloud Tasks |
| **BuildWorker** | Async Worker | Pulls tasks, injects ADK runtime, deploys to Vertex AI Agent Engine |
| **ProxyService** | Query | Resolves agent names to live Vertex AI endpoints, streams responses |

All four ran as **private Cloud Run services** behind Identity-Aware Proxy. The only public entry point was the Global Load Balancer.

### The Composio Service

A standalone FastAPI microservice that owned all tool integration logic:

- Maintained a database of per-user OAuth connections (SQLite, ready to scale)
- Managed Composio MCP server registrations per user
- Exposed a clean REST API the frontend used during the tool-selection carousel
- Generated MCP-compatible tool URLs that got embedded directly into the generated agent's config

This service was the reason tool setup was one click instead of a week of API docs.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 15, TypeScript, Tailwind CSS 4, shadcn/ui, glass morphism design |
| **Auth** | Clerk (multi-tenant, org-based) + Google IAP (backend security layer) |
| **Backend Services** | Python, FastAPI, Google ADK SDK, deployed on Cloud Run |
| **AI / Agents** | Google ADK, Vertex AI Agent Engine, Gemini models |
| **Async Pipeline** | Cloud Tasks (job queue), Firestore (state), GCS (artifact storage) |
| **Tool Integration** | Composio (250+ SaaS OAuth), MCP protocol (HTTP, SSE, STDIO transports) |
| **Infrastructure** | Terraform (IaC), GCP Global Load Balancer, IAP, Artifact Registry |
| **CI/CD** | Cloud Build, 3-branch strategy (develop → staging → production) |

---

## Repository Structure

This is a monorepo consolidating all platform components:

```
adk-build/
├── gateway/            # Four Python microservices — the backend brain
│   └── services/
│       ├── generator_service/   # Agent package generation
│       ├── deployment_service/  # Deployment orchestration
│       ├── build_worker/        # Async Vertex AI deployer
│       └── proxy_service/       # Live agent routing + streaming
│
├── frontend/           # Next.js frontend (v1) — Clerk auth, glass UI
├── frontend-full/      # Next.js frontend (v2) — IAP/BFF pattern, Cloud Run
│
├── composio-service/   # Tool integration microservice
│   └── main.py         # OAuth management, MCP URL generation, 250+ SaaS
│
├── infra/              # Terraform IaC v1 — production GCP environment
│   └── environments/production/
│
└── infra-v2/           # Terraform IaC v2 — 3-branch strategy (dev/staging/prod)
```

---

## The "Vercel for AI Agents" Positioning

Vercel's core insight was: *deployment complexity shouldn't be a barrier to shipping.* Push to git, get a URL. Everything else is handled.

ADK.Build applied that same insight to AI agents. The parallel holds up pretty cleanly:

| Vercel | ADK.Build |
|---|---|
| Connect your repo | Fill out the agent config form |
| Pick your framework | Choose your model + system prompt |
| Add environment variables | Select + authenticate your tools |
| Deploy | Deploy |
| `yourapp.vercel.app` | `agent.adk.build/org/agent-name` |
| Download build artifacts | Download ZIP (portable, self-hosted) |

The ZIP download option was the equivalent of Vercel's build output — a fully portable, self-contained artifact you could run anywhere without any lock-in to my platform.

---

## What I Built This With / Skills Demonstrated

- **Agent framework design** — Google ADK, MCP protocol, Vertex AI Agent Engine, multi-agent patterns
- **Microservices architecture** — CQRS pattern, 4 independently deployable services, async job pipeline with Cloud Tasks
- **Full-stack product** — Next.js BFF, server-side IAP token generation, real-time SSE streaming, glass morphism UI
- **Cloud infrastructure** — GCP (Cloud Run, Vertex AI, Firestore, GCS, Cloud Tasks, IAP, Global LB), Terraform IaC across 3 environments
- **Auth + multi-tenancy** — Clerk (org-based isolation), Google IAP (zero-trust backend), Composio OAuth (per-user tool auth)
- **Developer experience thinking** — The ZIP download wasn't an afterthought. Making the generated artifact portable and dependency-minimal was a deliberate product decision.

---

## Status: Archived

This project was **built and running in production in 2025**.

It was deprecated when Google ADK underwent significant API changes that broke the core packaging and deployment pipeline — the way agents were structured, deployed to Vertex AI, and queried changed enough that the generator's output stopped being compatible. Updating it would have meant essentially rebuilding the generator from scratch for the new API shape.

Rather than let it quietly rot in private repos, I'm preserving it here as a complete record of what was built. The architecture, the patterns, and the product thinking are all still valid — the specific ADK API calls are what aged.

---

## Running It (Historical Reference)

This project no longer runs as-is due to ADK API changes. It is preserved for reference only.

For historical context, each service was deployed independently to Cloud Run via Cloud Build triggers. Local development required:
- GCP project with Vertex AI, Cloud Run, Firestore, GCS, Cloud Tasks APIs enabled
- Clerk account for frontend auth
- Composio API key for tool integration
- Terraform for infrastructure provisioning (see `infra-v2/`)

---

*Built by [@jsbonsai](https://github.com/jsbonsai)*
