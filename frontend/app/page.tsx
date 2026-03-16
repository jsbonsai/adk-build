"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, Bot, Code, Zap, Shield, Sparkles } from "lucide-react"
import { useAuth } from "@clerk/nextjs"
import { useRouter } from "next/navigation"

export default function HomePage() {
  const { isSignedIn } = useAuth()
  const router = useRouter()

  const handleSignInClick = (e: React.MouseEvent) => {
    e.preventDefault()
    if (isSignedIn) {
      router.push("/dashboard")
    } else {
      router.push("/sign-in")
    }
  }

  const handleGetStartedClick = (e: React.MouseEvent) => {
    e.preventDefault()
    if (isSignedIn) {
      router.push("/dashboard/agents")
    } else {
      router.push("/sign-up")
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-neutral-100 dark:from-black dark:to-neutral-950">
      {/* Navigation */}
      <nav className="border-b bg-white/50 dark:bg-neutral-950/50 backdrop-blur-md sticky top-0 z-50">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-6 w-6 text-primary" />
            <span className="font-bold text-xl">ADK.Build</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/docs" className="text-sm font-medium hover:text-primary transition-colors">
              Documentation
            </Link>
            <Link href="/pricing" className="text-sm font-medium hover:text-primary transition-colors">
              Pricing
            </Link>
            <Button variant="outline" size="sm" onClick={handleSignInClick}>
              {isSignedIn ? "Dashboard" : "Sign In"}
            </Button>
            <Button size="sm" onClick={handleGetStartedClick}>
              Get Started
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <Badge variant="secondary" className="mb-4">
          <Sparkles className="h-3 w-3 mr-1" />
          Powered by Google ADK
        </Badge>
        <h1 className="text-5xl font-bold tracking-tight mb-6 bg-gradient-to-r from-neutral-900 to-neutral-600 dark:from-neutral-100 dark:to-neutral-400 bg-clip-text text-transparent">
          Build AI Agents in Minutes
        </h1>
        <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Create AI agents for free • No sign-up required • Export as ZIP or Dockerfile<br/>
          Deploy to production with one click using Google's Agent Development Kit
        </p>
        <div className="flex gap-4 justify-center">
          <Button size="lg" asChild>
            <Link href="/create">
              Create Agent Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" onClick={handleSignInClick}>
            {isSignedIn ? "Go to Dashboard" : "Sign In to Deploy"}
          </Button>
        </div>
      </section>

      {/* Features Grid */}
      <section className="container mx-auto px-4 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">Everything you need to build AI agents</h2>
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardHeader>
              <Code className="h-10 w-10 text-primary mb-2" />
              <CardTitle>Visual Agent Builder</CardTitle>
              <CardDescription>
                Build agents with our intuitive code editor. Supports Python with full ADK integration.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Zap className="h-10 w-10 text-primary mb-2" />
              <CardTitle>Instant Deployment</CardTitle>
              <CardDescription>
                Deploy to Vertex AI Agent Engine with one click. Automatic scaling and management included.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Shield className="h-10 w-10 text-primary mb-2" />
              <CardTitle>Enterprise Ready</CardTitle>
              <CardDescription>
                Built on Google Cloud with SOC2 compliance, API authentication, and usage monitoring.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* How it Works */}
      <section className="container mx-auto px-4 py-20 bg-white dark:bg-neutral-900 rounded-lg">
        <h2 className="text-3xl font-bold text-center mb-12">How it works</h2>
        <div className="max-w-3xl mx-auto space-y-8">
          <div className="flex gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
              1
            </div>
            <div>
              <h3 className="font-semibold mb-2">Write your agent code</h3>
              <p className="text-muted-foreground">
                Use our Monaco-powered editor to write Python code with Google ADK. 
                Access pre-built templates and examples.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
              2
            </div>
            <div>
              <h3 className="font-semibold mb-2">Test in real-time</h3>
              <p className="text-muted-foreground">
                Use our interactive playground to test your agent with streaming responses. 
                Debug and iterate quickly.
              </p>
            </div>
          </div>
          <div className="flex gap-4">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
              3
            </div>
            <div>
              <h3 className="font-semibold mb-2">Deploy and integrate</h3>
              <p className="text-muted-foreground">
                Deploy to production with one click. Get an API endpoint instantly. 
                Monitor usage and performance in real-time.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="container mx-auto px-4 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">Simple, transparent pricing</h2>
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          <Card className="relative">
            <Badge className="absolute -top-3 left-6" variant="secondary">Free Forever</Badge>
            <CardHeader className="pt-8">
              <CardTitle className="text-2xl">Agent Creation</CardTitle>
              <CardDescription className="text-lg">Perfect for developers and hobbyists</CardDescription>
            </CardHeader>
            <div className="px-6 pb-6">
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">Unlimited agent creation</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">Export as ZIP or Dockerfile</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">MCP server integration</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">All agent templates</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">No sign-up required</span>
                </li>
              </ul>
              <Button className="w-full" asChild>
                <Link href="/create">Create Agent Free</Link>
              </Button>
            </div>
          </Card>
          
          <Card className="relative border-primary">
            <Badge className="absolute -top-3 left-6">Most Popular</Badge>
            <CardHeader className="pt-8">
              <CardTitle className="text-2xl">ADK.Build Deploy</CardTitle>
              <CardDescription className="text-lg">For production deployments</CardDescription>
            </CardHeader>
            <div className="px-6 pb-6">
              <ul className="space-y-3 mb-6">
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">Everything in Free</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">One-click deployment</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">10,000 API calls/month free</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">Custom domain (agent.adk.build)</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600 mt-0.5">✓</span>
                  <span className="text-sm">Auto-scaling & monitoring</span>
                </li>
              </ul>
              <Button className="w-full" variant="default" onClick={handleGetStartedClick}>
                Sign Up to Deploy
              </Button>
            </div>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl font-bold mb-4">Ready to build your first agent?</h2>
        <p className="text-xl text-muted-foreground mb-8">
          Create agents instantly • Download packages • Deploy when ready
        </p>
        <div className="flex gap-4 justify-center">
          <Button size="lg" asChild>
            <Link href="/create">
              Create Agent Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" onClick={handleGetStartedClick}>
            Sign Up to Deploy
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-white dark:bg-neutral-950">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">© 2024 ADK.Build</span>
            </div>
            <div className="flex gap-6">
              <Link href="/privacy" className="text-sm text-muted-foreground hover:text-foreground">
                Privacy
              </Link>
              <Link href="/terms" className="text-sm text-muted-foreground hover:text-foreground">
                Terms
              </Link>
              <Link href="/docs" className="text-sm text-muted-foreground hover:text-foreground">
                Docs
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}