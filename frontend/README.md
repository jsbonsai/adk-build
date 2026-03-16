# ADK.Build Frontend

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-15.4.6-black" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5.0-blue" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind-4.0-38B2AC" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Clerk-6.31-6C47FF" alt="Clerk" />
  <img src="https://img.shields.io/badge/Status-Production%20Ready-brightgreen" alt="Status" />
</p>

## 🚀 Overview

ADK.Build is a comprehensive platform for creating, deploying, and managing AI agents using Google's Agent Development Kit (ADK) on Vertex AI. This frontend application provides a modern, intuitive interface for the three-service architecture that powers the agent deployment pipeline.

### 🎯 Key Features

- **Agent Creation Wizard** - Intuitive multi-step form for configuring AI agents
- **Real-time Deployment Tracking** - Live status updates during agent generation and deployment
- **Package Management** - Download generated agent packages for local deployment
- **Multi-tenant Architecture** - Organization-based isolation with Clerk authentication
- **Dashboard Analytics** - Monitor agent performance and usage metrics
- **Responsive Design** - Mobile-friendly interface with glass morphism UI

## 🏗️ Architecture

ADK.Build follows a three-service architecture designed for scalability and reliability:

```
┌─────────────────┐     ┌─────────────────┐     ┌──────────────────┐
│                 │     │                 │     │                  │
│  Frontend       │────▶│  Backend        │────▶│  ADK Generator   │
│  (Next.js)      │     │  (Orchestrator) │     │  Service         │
│                 │     │                 │     │                  │
└─────────────────┘     └────────┬────────┘     └──────────────────┘
                                 │                        │
                                 │                        ▼
                                 │               ┌──────────────────┐
                                 │               │                  │
                                 └──────────────▶│  Cloud Storage   │
                                                 │                  │
                         ┌──────────────────┐    └──────────────────┘
                         │                  │
                         │  Vertex AI       │◀───── Cloud Tasks
                         │  Agent Engine    │
                         │                  │
                         └──────────────────┘
```

### Service Responsibilities

1. **Frontend (This Repository)**
   - User interface for agent configuration
   - Real-time deployment status tracking
   - Package download management
   - Organization-based multi-tenancy

2. **Backend Orchestrator**
   - API gateway and request routing
   - Service-to-service authentication
   - Deployment orchestration via Cloud Tasks
   - Status updates to Firestore

3. **ADK Generator Service**
   - Agent package generation
   - Code synthesis and bundling
   - Upload to Cloud Storage
   - Version management

## 🛠️ Tech Stack

- **Framework**: Next.js 15.4.6 (App Router)
- **Language**: TypeScript 5.0
- **Styling**: Tailwind CSS 4.0 with custom glass morphism
- **Authentication**: Clerk (Multi-tenant with organizations)
- **State Management**: React Query (TanStack Query)
- **UI Components**: Radix UI with custom styling
- **Deployment**: Vercel / Cloud Run
- **API Integration**: REST with Server-Sent Events (SSE)

## 🚦 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Git
- Clerk account for authentication
- Google Cloud project (for production)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/jsbonsai/adk-build-frontend.git
cd adk-build-frontend
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.local.example .env.local
```

4. Configure your `.env.local` file (see Environment Variables section)

5. Run the development server:
```bash
npm run dev
```

Open [http://localhost:8169](http://localhost:8169) to view the application.

## 🔐 Environment Variables

### Development (.env.local)

```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/dashboard
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/dashboard

# Backend Services
BACKEND_URL=http://127.0.0.1:8000
NODE_ENV=development

# Optional - Enable mock data for development
USE_MOCK_DATA=true
```

### Production (.env.production)

```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
CLERK_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_CLERK_DOMAIN=auth.adk.build

# Backend Services
BACKEND_API_URL=https://api.adk.build
AGENT_GENERATOR_URL=https://agents.adk.build
AGENT_ENGINE_ENDPOINT=https://your-agent-engine-endpoint.com

# Google Cloud
GOOGLE_SERVICE_ACCOUNT_KEY_BASE64=<base64-encoded-service-account-json>
ADK_API_KEY=<your-api-gateway-key>

# Environment
NODE_ENV=production
```

## 📚 API Integration

The frontend integrates with the backend through these main endpoints:

### Agent Management
- `POST /platform/deploy` - Create and deploy a new agent
- `GET /platform/deploy/{id}/status` - Check deployment status
- `GET /platform/agents` - List all agents for an organization
- `GET /agents/{name}/download` - Download agent package

### Agent Interaction
- `POST /agents/{id}/query` - Send queries to deployed agents
- `GET /agents/{id}/stream` - Server-sent events for streaming responses

### Health & Monitoring
- `GET /api/health` - Health check endpoint

## 🔄 Development Workflow

### Project Structure
```
adk-build-frontend/
├── app/                    # Next.js app router pages
│   ├── api/               # API route handlers
│   ├── dashboard/         # Dashboard pages
│   └── (auth)/           # Authentication pages
├── components/            # React components
│   ├── ui/               # Reusable UI components
│   └── wizard-tabs/      # Agent creation wizard tabs
├── hooks/                 # Custom React hooks
├── lib/                   # Utility functions
├── types/                 # TypeScript type definitions
└── public/               # Static assets
```

### Key Components

1. **Agent Creation Wizard** (`components/agent-creation-wizard.tsx`)
   - Multi-step form for agent configuration
   - Real-time validation
   - Template selection

2. **Dashboard** (`app/dashboard/agents/page.tsx`)
   - Agent listing with status indicators
   - Quick actions (deploy, download, delete)
   - Search and filtering

3. **Deployment Status** (`hooks/use-agents.ts`)
   - Real-time polling for deployment updates
   - Automatic retry logic
   - Error handling

## 🚀 Deployment

### Vercel Deployment

1. Fork/clone this repository
2. Connect to Vercel via GitHub
3. Configure environment variables in Vercel dashboard
4. Deploy!

### Docker Deployment

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
EXPOSE 3000
CMD ["npm", "start"]
```

## 📊 Status Flow

The agent deployment follows this status progression:

```
pending → generating → deploying → completed
   ↓          ↓            ↓           ↓
 failed    failed       failed     (success)
```

- **pending**: Request received, initializing
- **generating**: ADK Generator creating package (5-30s)
- **deploying**: Deploying to Vertex AI (3-5 min)
- **completed**: Agent ready for use
- **failed**: Error occurred (with service identification)

## 🧪 Testing

### Run Tests
```bash
npm test                 # Run all tests
npm run test:watch      # Watch mode
npm run test:coverage   # Coverage report
```

### Linting
```bash
npm run lint            # Check for linting errors
npm run lint:fix        # Auto-fix linting errors
```

## 🤝 Contributing

We welcome contributions! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Code Style
- Use TypeScript for all new code
- Follow the existing component patterns
- Write tests for new features
- Update documentation as needed

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Built with [Next.js](https://nextjs.org/) by Vercel
- Authentication by [Clerk](https://clerk.com/)
- UI components from [Radix UI](https://www.radix-ui.com/)
- Styled with [Tailwind CSS](https://tailwindcss.com/)
- Deployed on [Vercel](https://vercel.com/)

## 📞 Support

For support, please:
- Check the [documentation](https://docs.adk.build)
- Open an [issue](https://github.com/jsbonsai/adk-build-frontend/issues)
- Contact the team at support@adk.build

---

<p align="center">
  Made with ❤️ by the ADK.Build Team
</p>