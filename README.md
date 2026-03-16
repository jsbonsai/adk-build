# ADK.Build — The Vercel for AI Agents

![Status](https://img.shields.io/badge/status-archived-lightgrey)
![Built](https://img.shields.io/badge/built-2025-blue)
![Stack](https://img.shields.io/badge/stack-Google%20ADK%20%7C%20Vertex%20AI%20%7C%20Next.js%20%7C%20Terraform-informational)

> **What if deploying a production-ready AI agent was as simple as filling out a form?**

ADK.Build was a full-stack SaaS platform I built around Google's Agent Development Kit (ADK). The core idea: abstract away every hard part of AI agent development — tool integration, OAuth, packaging, cloud deployment — into a clean UI anyone could use.

You supply a name, a system prompt, and pick the tools you want. ADK.Build handles the rest.

---

## What's Real in This Repo

This monorepo was consolidated from multiple private working repositories that were developed and iterated on throughout 2025. The git history here doesn't reflect the full development timeline — it reflects the consolidation. What was real:

- All four backend microservices were deployed and running on GCP Cloud Run in production
- The frontend was live at `www.adk.build` with Clerk authentication and real user flows
- The Composio OAuth bridge was handling real tool connections
- Agents were being generated, packaged to GCS, and deployed to Vertex AI Agent Engine
- The proxy was routing live traffic to deployed agents under `agent.adk.build`

This is preserved as a complete architecture and implementation reference, not a README-only artifact.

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

### Component Documentation

Each component has its own README covering setup, architecture decisions, and implementation details:

| Component | README | What's covered |
|---|---|---|
| **Gateway** | [gateway/README.md](gateway/README.md) | Service overview, API contracts, deployment status, MCP tool integration |
| ↳ GeneratorService | [gateway/services/generator_service/README.md](gateway/services/generator_service/README.md) | Agent package generation, MCP transport handling, export formats |
| ↳ DeploymentService | [gateway/services/deployment_service/README.md](gateway/services/deployment_service/README.md) | Deployment orchestration, Cloud Tasks queueing, Firestore state |
| ↳ BuildWorker | [gateway/services/build_worker/README.md](gateway/services/build_worker/README.md) | Vertex AI deployment, ADK runtime injection, async job handling |
| ↳ ProxyService | [gateway/services/proxy_service/README.md](gateway/services/proxy_service/README.md) | Agent routing, live endpoint resolution, SSE streaming |
| **Composio Service** | [composio-service/README.md](composio-service/README.md) | OAuth flow, MCP URL generation, per-user tool isolation |
| **Frontend (v1)** | [frontend/README.md](frontend/README.md) | Clerk auth, agent creation wizard, glass UI, deployment flow |
| **Frontend (v2)** | [frontend-full/README.md](frontend-full/README.md) | IAP/BFF pattern, Cloud Run deployment, server-side auth |
| **Infra v1** | [infra/README.md](infra/README.md) | GCP architecture, Global LB, IAP, Cloud Run modules |
| **Infra v2** | [infra-v2/README.md](infra-v2/README.md) | 3-branch Terraform strategy, dev/staging/prod environments |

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

I ran it until the GCP bills outpaced what I could sustain as a solo project — Vertex AI, Cloud Run, Cloud Tasks, and a Global Load Balancer add up fast. That's the honest reason development slowed before the final deprecation trigger arrived.

That trigger was a combination of two upstream breaking changes hitting at the same time: the Google ADK framework itself shipped a version with breaking changes to how agents were packaged and deployed, and Composio simultaneously had breaking changes to its MCP integration layer. Either one alone would have been a manageable fix. Both together, with no revenue and no pressing reason to keep the infrastructure running, made continuing a bad bet.

To be clear — this wasn't a fundamental flaw in the approach. It was a framework dependency problem. The underlying Google APIs didn't change. ADK as a framework did, and Composio's integration surface did. If I'd decoupled the generator more aggressively from ADK's internals (which I noted in the retrospective above), the blast radius would have been smaller. That's the real lesson.

Rather than let it quietly rot in private repos, I'm preserving it here as a complete record of what was built. The architecture, the patterns, and the product thinking are all still valid — specific framework API calls are what aged.

---

## What I'd Do Differently

Building this taught me things I couldn't have learned any other way. With that context:

**Decouple the generator from the ADK version.** The reason it broke was tight coupling between the generator's output and ADK's internal packaging API. I'd build the generator as a pure template engine — take a spec in, emit idiomatic Python out — so that when ADK's deployment API changes, only the templates need updating, not the whole pipeline.

**Framework lock-in is a real cost.** I learned that you don't actually need a framework if you're comfortable making direct API calls to your LLM provider. You can build almost anything with raw API calls and enough persistence. Frameworks accelerate the first 70% and sometimes constrain the last 30%. I'd be more deliberate upfront about where the framework boundary ends and where I'm responsible for the glue.

**Instrument cloud costs from day one.** GCP's billing visibility is delayed and fragmented across services. I was flying blind on spend until the bill landed. I'd set up budget alerts and per-service cost attribution before writing the first line of application code.

**Stream deployment status over WebSocket from the start.** Polling Firestore for deployment status worked but felt janky. It was always on the roadmap to replace with WebSocket streaming — I'd just start there.

**Validate the auth-baking story end-to-end earlier.** The tool carousel and OAuth capture were built with confidence, but the "baked auth survives export to ZIP and runs locally" guarantee needed more rigorous testing earlier in the process.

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
