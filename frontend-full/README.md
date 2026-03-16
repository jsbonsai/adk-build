# ADK.Build Frontend - The Command Center UI

This repository contains the source code for the ADK.Build user interface, a modern web application built with Next.js, React, and TypeScript.

## Architecture: The Backend-for-Frontend (BFF) Pattern

This is not just a static UI. It is a full-stack Next.js application that serves as our **Backend-for-Frontend (BFF)**. This is a critical architectural pattern that provides both security and a great developer experience.

*   **Client-Side:** The user interface is built with React and styled with Tailwind CSS, using `shadcn/ui` for our component library.
*   **Server-Side (The BFF):** The Next.js server runs in a Node.js environment on Cloud Run. Its API routes (in `src/app/api/`) are responsible for:
    1.  Securely authenticating to our GCP backend using a service account.
    2.  Generating Google-signed OIDC tokens required by Identity-Aware Proxy (IAP).
    3.  Calling our private backend microservices (`api.adk.build`, `agent.adk.build`).
    4.  Proxying the results back to the client-side React components.

This pattern ensures that no sensitive credentials or complex logic are ever exposed to the user's browser.

## Tech Stack

*   **Framework:** [Next.js 14+](https://nextjs.org/) (with App Router)
*   **Language:** [TypeScript](https://www.typescriptlang.org/)
*   **Styling:** [Tailwind CSS](https://tailwindcss.com/)
*   **Component Library:** [shadcn/ui](https://ui.shadcn.com/)
*   **Authentication:** [Google Auth Library for Node.js](https://github.com/googleapis/google-auth-library-nodejs) (in the BFF)
*   **Deployment:** [Google Cloud Run](https://cloud.google.com/run)

## Project Structure

```
adk-build-frontend-full/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/                # API routes (BFF endpoints)
│   │   │   ├── agents/         # Agent management endpoints
│   │   │   ├── deployments/    # Deployment endpoints
│   │   │   └── proxy/          # Proxy to backend services
│   │   ├── layout.tsx          # Root layout with providers
│   │   ├── page.tsx            # Home page
│   │   └── globals.css         # Global styles
│   ├── components/             # React components
│   │   ├── ui/                 # shadcn/ui components
│   │   ├── agents/             # Agent-related components
│   │   ├── deployments/        # Deployment components
│   │   └── shared/             # Shared components
│   └── lib/                    # Utilities and helpers
│       ├── auth.ts             # Authentication helpers
│       ├── api-client.ts       # API client for backend calls
│       └── utils.ts            # Utility functions
├── public/                     # Static assets
├── Dockerfile                  # Container configuration
├── cloudbuild.yaml            # CI/CD pipeline
└── package.json               # Dependencies and scripts
```

## Getting Started

### Prerequisites

*   Node.js (v20 or later)
*   `npm` (or `yarn`, `pnpm`, `bun`)
*   Google Cloud SDK (`gcloud`) authenticated locally
*   Access to the ADK.Build GCP project

### Environment Variables

Create a `.env.local` file in the root directory:

```bash
# GCP Configuration
NEXT_PUBLIC_GCP_PROJECT_ID=adk-build-prod
GCP_PROJECT_NUMBER=40102739311
GCP_REGION=us-central1

# IAP Configuration
IAP_CLIENT_ID=40102739311-aurqt891ip6nrfjie6np93r94cd8emak.apps.googleusercontent.com

# Backend Service URLs (for local development)
GENERATOR_SERVICE_URL=https://api.adk.build/generator
DEPLOYMENT_SERVICE_URL=https://api.adk.build/deployment
PROXY_SERVICE_URL=https://agent.adk.build

# Feature Flags
NEXT_PUBLIC_ENABLE_ANALYTICS=true
NEXT_PUBLIC_ENABLE_DEBUG=false
```

### Installation

1. **Clone the repository:**
```bash
git clone https://github.com/jsbonsai/adk-build-frontend-full.git
cd adk-build-frontend-full
```

2. **Install dependencies:**
```bash
npm install
```

3. **Run the development server:**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the application.

## Development

### Key Scripts

```bash
# Development
npm run dev          # Start development server with hot reload
npm run build        # Build production bundle
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript compiler check

# Testing
npm run test         # Run unit tests
npm run test:e2e     # Run end-to-end tests
npm run test:watch   # Run tests in watch mode

# Deployment
npm run deploy:staging     # Deploy to staging environment
npm run deploy:production  # Deploy to production (requires approval)
```

### Making API Calls to Backend Services

The BFF pattern means all backend calls go through our API routes:

```typescript
// Client-side component
import { useState } from 'react';

export function DeployAgent() {
  const [loading, setLoading] = useState(false);
  
  async function handleDeploy() {
    setLoading(true);
    try {
      // Call our BFF endpoint, not the backend directly
      const response = await fetch('/api/deployments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentCode: '...',
          agentName: 'my-agent'
        })
      });
      
      const data = await response.json();
      console.log('Deployment started:', data.deploymentId);
    } finally {
      setLoading(false);
    }
  }
  
  return (
    <button onClick={handleDeploy} disabled={loading}>
      Deploy Agent
    </button>
  );
}
```

```typescript
// BFF API route (src/app/api/deployments/route.ts)
import { NextRequest, NextResponse } from 'next/server';
import { GoogleAuth } from 'google-auth-library';

const auth = new GoogleAuth();

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Generate OIDC token for IAP authentication
    const client = await auth.getIdTokenClient(
      'https://api.adk.build/deployment'
    );
    
    // Call the backend service with proper authentication
    const backendResponse = await client.request({
      url: 'https://api.adk.build/deployment/deploy',
      method: 'POST',
      data: body
    });
    
    return NextResponse.json(backendResponse.data);
  } catch (error) {
    console.error('Deployment failed:', error);
    return NextResponse.json(
      { error: 'Deployment failed' },
      { status: 500 }
    );
  }
}
```

## UI Components

We use [shadcn/ui](https://ui.shadcn.com/) for our component library. Components are stored in `src/components/ui/`.

### Adding New Components

```bash
# Install a new shadcn/ui component
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add dialog
```

### Example Component Usage

```tsx
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function AgentCard({ agent }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{agent.name}</CardTitle>
        <CardDescription>{agent.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <p>Status: {agent.status}</p>
        <Button onClick={() => handleDeploy(agent)}>
          Deploy Agent
        </Button>
      </CardContent>
    </Card>
  );
}
```

## Styling

We use Tailwind CSS for styling. The configuration is in `tailwind.config.ts`.

### Theme Customization

```typescript
// tailwind.config.ts
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0070f3',
          dark: '#0051cc',
        },
        secondary: {
          DEFAULT: '#ff4081',
          dark: '#c60055',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      }
    }
  }
}
```

## Authentication Flow

The application uses Google Identity-Aware Proxy (IAP) for authentication:

1. User visits `www.adk.build`
2. IAP redirects to Google sign-in if not authenticated
3. After successful authentication, IAP sets secure session cookies
4. The frontend can now make authenticated requests to backend services
5. The BFF generates OIDC tokens for service-to-service calls

### Getting User Information

```typescript
// src/app/api/user/route.ts
export async function GET(request: NextRequest) {
  // IAP adds user information in headers
  const email = request.headers.get('X-Goog-Authenticated-User-Email');
  const userId = request.headers.get('X-Goog-Authenticated-User-Id');
  
  return NextResponse.json({
    email: email?.replace('accounts.google.com:', ''),
    userId: userId?.replace('accounts.google.com:', ''),
  });
}
```

## State Management

We use React's built-in state management with Context API for global state:

```typescript
// src/contexts/AppContext.tsx
import { createContext, useContext, useState, ReactNode } from 'react';

interface AppContextType {
  agents: Agent[];
  deployments: Deployment[];
  currentUser: User | null;
  refreshAgents: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  async function refreshAgents() {
    const response = await fetch('/api/agents');
    const data = await response.json();
    setAgents(data);
  }
  
  return (
    <AppContext.Provider value={{
      agents,
      deployments,
      currentUser,
      refreshAgents
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within AppProvider');
  }
  return context;
}
```

## Testing

### Unit Tests

We use Jest and React Testing Library for unit tests:

```typescript
// src/components/AgentCard.test.tsx
import { render, screen } from '@testing-library/react';
import { AgentCard } from './AgentCard';

describe('AgentCard', () => {
  it('displays agent name and description', () => {
    const agent = {
      name: 'Test Agent',
      description: 'A test agent',
      status: 'active'
    };
    
    render(<AgentCard agent={agent} />);
    
    expect(screen.getByText('Test Agent')).toBeInTheDocument();
    expect(screen.getByText('A test agent')).toBeInTheDocument();
    expect(screen.getByText('Status: active')).toBeInTheDocument();
  });
});
```

### End-to-End Tests

We use Playwright for E2E tests:

```typescript
// tests/deployment.spec.ts
import { test, expect } from '@playwright/test';

test('deploy new agent', async ({ page }) => {
  await page.goto('http://localhost:3000');
  
  // Click deploy button
  await page.click('text=Deploy New Agent');
  
  // Fill in agent details
  await page.fill('[name="agentName"]', 'test-agent');
  await page.fill('[name="agentCode"]', 'class Agent: pass');
  
  // Submit deployment
  await page.click('text=Deploy');
  
  // Verify deployment started
  await expect(page.locator('text=Deployment started')).toBeVisible();
});
```

## Deployment

This application is containerized and deployed as a public service on **Google Cloud Run**. The CI/CD pipeline is defined in `cloudbuild.yaml`.

### Docker Configuration

```dockerfile
# Dockerfile
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
ENV PORT 3000
CMD ["node", "server.js"]
```

### CI/CD Pipeline

The application uses Cloud Build for continuous deployment:

```yaml
# cloudbuild.yaml
steps:
  # Build the container image
  - name: 'gcr.io/cloud-builders/docker'
    args:
      - 'build'
      - '--cache-from'
      - 'us-central1-docker.pkg.dev/$PROJECT_ID/adk-build-frontend/adk-build-frontend:latest'
      - '-t'
      - 'us-central1-docker.pkg.dev/$PROJECT_ID/adk-build-frontend/adk-build-frontend:$SHORT_SHA'
      - '-t'
      - 'us-central1-docker.pkg.dev/$PROJECT_ID/adk-build-frontend/adk-build-frontend:latest'
      - '.'
  
  # Push to Container Registry
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', '--all-tags', 'us-central1-docker.pkg.dev/$PROJECT_ID/adk-build-frontend/adk-build-frontend']
  
  # Deploy to Cloud Run
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: gcloud
    args:
      - 'run'
      - 'deploy'
      - 'adk-build-frontend'
      - '--image'
      - 'us-central1-docker.pkg.dev/$PROJECT_ID/adk-build-frontend/adk-build-frontend:$SHORT_SHA'
      - '--region'
      - 'us-central1'
      - '--platform'
      - 'managed'
      - '--allow-unauthenticated'  # IAP handles authentication

options:
  logging: CLOUD_LOGGING_ONLY
  
timeout: '1200s'
```

### Manual Deployment

For manual deployments (not recommended for production):

```bash
# Build and push Docker image
docker build -t us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest .
docker push us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest

# Deploy to Cloud Run
gcloud run deploy adk-build-frontend \
  --image us-central1-docker.pkg.dev/adk-build-prod/adk-build-frontend/adk-build-frontend:latest \
  --region us-central1 \
  --platform managed \
  --allow-unauthenticated
```

## Performance Optimization

### Image Optimization

Next.js automatically optimizes images:

```tsx
import Image from 'next/image';

export function AgentLogo() {
  return (
    <Image
      src="/agent-logo.png"
      alt="Agent Logo"
      width={200}
      height={200}
      priority  // Load immediately for above-the-fold images
    />
  );
}
```

### Code Splitting

Next.js automatically code-splits at the page level. For component-level splitting:

```typescript
import dynamic from 'next/dynamic';

// Load heavy component only when needed
const HeavyChart = dynamic(() => import('@/components/HeavyChart'), {
  loading: () => <p>Loading chart...</p>,
  ssr: false  // Disable server-side rendering for client-only components
});
```

### Caching Strategies

```typescript
// src/app/api/agents/route.ts
export async function GET() {
  // Cache for 60 seconds
  return NextResponse.json(agents, {
    headers: {
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    },
  });
}
```

## Monitoring

### Client-Side Monitoring

We use Google Analytics for client-side monitoring:

```typescript
// src/app/layout.tsx
import { GoogleAnalytics } from '@next/third-parties/google';

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
      <GoogleAnalytics gaId="G-XXXXXXXXXX" />
    </html>
  );
}
```

### Server-Side Monitoring

Cloud Run automatically provides metrics in Google Cloud Console:

- Request count and latency
- Error rates
- CPU and memory usage
- Cold start frequency

Access metrics at: Console > Cloud Run > adk-build-frontend > Metrics

## Troubleshooting

### Common Issues

#### Issue: "Failed to fetch" errors in development
**Cause:** Backend services not accessible locally  
**Solution:** Ensure you're authenticated with gcloud:
```bash
gcloud auth application-default login
```

#### Issue: CORS errors when calling backend
**Cause:** Direct backend calls from browser  
**Solution:** Always use BFF endpoints in `/api/*` instead of direct backend URLs

#### Issue: Authentication not working locally
**Cause:** IAP not available in local development  
**Solution:** Mock authentication in development:
```typescript
// src/lib/auth.ts
export async function getUser() {
  if (process.env.NODE_ENV === 'development') {
    return { email: 'dev@example.com', id: 'dev-user' };
  }
  // Production IAP logic
}
```

#### Issue: Slow initial page load
**Cause:** Large bundle size  
**Solution:** Analyze and optimize bundle:
```bash
npm run build
npm run analyze  # Opens bundle analyzer
```

## Security Best Practices

1. **Never expose secrets:** All sensitive data stays in the BFF
2. **Validate inputs:** Use zod for schema validation
3. **Sanitize outputs:** Prevent XSS attacks
4. **Use HTTPS everywhere:** Enforced by Cloud Run
5. **Regular updates:** Keep dependencies current

## Contributing

Please read our [Contributing Guide](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## License

This project is proprietary software owned by ADK.Build.

## Support

- **Documentation:** [https://docs.adk.build](https://docs.adk.build)
- **Slack:** #adk-build-frontend
- **Issues:** [GitHub Issues](https://github.com/jsbonsai/adk-build-frontend-full/issues)

---

*Built with ❤️ by the ADK.Build team. Making AI deployment as simple as clicking a button.*