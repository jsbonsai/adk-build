"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  BookOpen, 
  Code, 
  Lightbulb, 
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Copy,
  ExternalLink,
  Zap,
  Terminal,
  FileCode,
  GitBranch,
  Rocket,
  Shield,
  Cloud,
  Database,
  Info,
  FileText,
  Layout
} from "lucide-react"

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false })

export default function DocsPreviewPage() {
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  const copyToClipboard = async (code: string, id: string) => {
    await navigator.clipboard.writeText(code)
    setCopiedCode(id)
    setTimeout(() => setCopiedCode(null), 2000)
  }

  const codeExamples = {
    quickStart: `// Example code snippet
const config = {
  name: 'example',
  version: '1.0.0',
  settings: {
    theme: 'dark',
    language: 'en'
  }
}

// Initialize
function initialize(config) {
  console.log('Initializing with:', config)
  return true
}`,
    
    configuration: `{
  "component": "ConfigurationExample",
  "type": "json",
  "syntax": "json5",
  "features": [
    "syntax-highlighting",
    "auto-formatting",
    "validation"
  ],
  "options": {
    "readOnly": false,
    "minimap": true,
    "lineNumbers": "on"
  }
}`,

    apiExample: `// API Example
async function fetchData(endpoint) {
  const response = await fetch(endpoint, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  })
  
  return response.json()
}`
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold gradient-text mb-2">Documentation Reference Page</h1>
        <p className="text-muted-foreground">
          Visual component reference guide for documentation UI system
        </p>
      </div>

      {/* Hero Section Component */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layout className="h-4 w-4" />
          <code className="text-xs bg-muted px-2 py-1 rounded">Hero Section Component</code>
          <span className="text-xs">Card with glass effect, no border</span>
        </div>
        <Card className="glass glass-hover border-0">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2 mb-2">
              <BookOpen className="h-6 w-6 text-primary" />
              <Badge variant="outline" className="text-xs">v1.0.0</Badge>
            </div>
            <CardTitle className="text-3xl font-bold gradient-text">
              Hero Section Title
            </CardTitle>
            <CardDescription className="text-base mt-2">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor 
              incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud 
              exercitation ullamco laboris.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <Button className="glass-primary">
                <Rocket className="mr-2 h-4 w-4" />
                Primary Action
              </Button>
              <Button variant="glass">
                <GitBranch className="mr-2 h-4 w-4" />
                Secondary Action
              </Button>
              <Button variant="glass" asChild>
                <a href="#" target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  External Link
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Code Editor with Sidebar Section */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileCode className="h-4 w-4" />
          <code className="text-xs bg-muted px-2 py-1 rounded">Code Editor with Sidebar</code>
          <span className="text-xs">Grid layout, 2:1 ratio with Monaco Editor</span>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="glass glass-hover lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-yellow-500" />
                Section Title with Icon
              </CardTitle>
              <CardDescription>
                Lorem ipsum dolor sit amet, consectetur adipiscing elit
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium">Step 1: Command Example</h4>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => copyToClipboard('npm install example-package', 'install')}
                  >
                    {copiedCode === 'install' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="h-20 rounded-lg overflow-hidden">
                  <MonacoEditor
                    height="100%"
                    language="bash"
                    theme="vs-dark"
                    value="npm install example-package"
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      lineNumbers: 'off',
                      folding: false,
                      fontSize: 14,
                      padding: { top: 10, bottom: 10 }
                    }}
                  />
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus lacinia odio vitae vestibulum.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium">Step 2: Code Implementation</h4>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => copyToClipboard(codeExamples.quickStart, 'quickstart')}
                  >
                    {copiedCode === 'quickstart' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                <div className="h-80 rounded-lg overflow-hidden">
                  <MonacoEditor
                    height="100%"
                    language="typescript"
                    theme="vs-dark"
                    value={codeExamples.quickStart}
                    options={{
                      readOnly: true,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      fontSize: 14,
                      padding: { top: 10, bottom: 10 }
                    }}
                  />
                </div>
                <p className="text-sm text-muted-foreground mt-2">
                  Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Sidebar Cards */}
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Info className="h-4 w-4" />
                <code className="text-xs bg-muted px-2 py-1 rounded">Feature Cards</code>
              </div>
              <Card className="glass glass-hover">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Cloud className="h-4 w-4 text-blue-500" />
                    Feature Title
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit. 
                    Praesent commodo cursus magna.
                  </p>
                </CardContent>
              </Card>

              <Card className="glass glass-hover">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Shield className="h-4 w-4 text-green-500" />
                    Security Feature
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Vestibulum id ligula porta felis euismod semper. 
                    Nullam quis risus eget urna mollis.
                  </p>
                </CardContent>
              </Card>

              <Card className="glass glass-hover">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Database className="h-4 w-4 text-purple-500" />
                    Data Feature
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    Curabitur blandit tempus porttitor. Vivamus sagittis 
                    lacus vel augue laoreet rutrum.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>

      {/* Alert Cards Section */}
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertTriangle className="h-4 w-4" />
            <code className="text-xs bg-muted px-2 py-1 rounded">Alert Card - Warning</code>
            <span className="text-xs">Orange border/background for important information</span>
          </div>
          <Card className="glass border-orange-500/30 bg-orange-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-orange-600 dark:text-orange-400">
                <Lightbulb className="h-5 w-5" />
                Important Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-4 w-4 text-orange-500 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Warning Title</p>
                  <p className="text-sm text-muted-foreground">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor 
                    incididunt ut labore et dolore magna aliqua.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-4 w-4 text-orange-500 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Additional Warning</p>
                  <p className="text-sm text-muted-foreground">
                    Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut 
                    aliquip ex ea commodo consequat.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <AlertCircle className="h-4 w-4" />
            <code className="text-xs bg-muted px-2 py-1 rounded">Alert Card - Critical</code>
            <span className="text-xs">Red border/background for critical warnings</span>
          </div>
          <Card className="glass border-red-500/30 bg-red-500/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertCircle className="h-5 w-5" />
                Critical Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-3">
                <AlertCircle className="h-4 w-4 text-red-500 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Critical Warning</p>
                  <p className="text-sm text-muted-foreground">
                    Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore 
                    eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Full Width Code Example */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileCode className="h-4 w-4" />
          <code className="text-xs bg-muted px-2 py-1 rounded">Full Width Code Card</code>
          <span className="text-xs">Monaco Editor with file badge and copy button</span>
        </div>
        <Card className="glass glass-hover">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCode className="h-5 w-5" />
              Configuration Example
            </CardTitle>
            <CardDescription>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between mb-2">
                <Badge variant="outline">config.json</Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => copyToClipboard(codeExamples.configuration, 'config')}
                >
                  {copiedCode === 'config' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
              <div className="h-96 rounded-lg overflow-hidden">
                <MonacoEditor
                  height="100%"
                  language="json"
                  theme="vs-dark"
                  value={codeExamples.configuration}
                  options={{
                    readOnly: true,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    fontSize: 14,
                    padding: { top: 10, bottom: 10 }
                  }}
                />
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Beta/Disabled Features */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Terminal className="h-4 w-4" />
          <code className="text-xs bg-muted px-2 py-1 rounded">Beta Feature Card</code>
          <span className="text-xs">Reduced opacity and grayscale for beta/coming soon features</span>
        </div>
        <Card className="glass opacity-80 grayscale-[30%]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Terminal className="h-5 w-5" />
              Beta Features
              <Badge variant="secondary" className="ml-2">BETA</Badge>
            </CardTitle>
            <CardDescription>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">NEW</Badge>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Feature Name</p>
                  <p className="text-sm text-muted-foreground">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit. Vivamus lacinia 
                    odio vitae vestibulum vestibulum.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Badge variant="outline" className="mt-0.5">COMING SOON</Badge>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Upcoming Feature</p>
                  <p className="text-sm text-muted-foreground">
                    Cras vehicula rutrum mauris, donec fermentum, magna cursus efficitur 
                    tincidunt, augue velit bibendum nunc.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabbed Content */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Layout className="h-4 w-4" />
          <code className="text-xs bg-muted px-2 py-1 rounded">Tabbed Content Card</code>
          <span className="text-xs">Tabs component with Monaco Editor content</span>
        </div>
        <Card className="glass glass-hover">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code className="h-5 w-5" />
              Tabbed Documentation
            </CardTitle>
            <CardDescription>
              Lorem ipsum dolor sit amet, consectetur adipiscing elit
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="tab1" className="w-full">
              <TabsList className="grid w-full grid-cols-3 glass">
                <TabsTrigger value="tab1">Tab One</TabsTrigger>
                <TabsTrigger value="tab2">Tab Two</TabsTrigger>
                <TabsTrigger value="tab3">Tab Three</TabsTrigger>
              </TabsList>
              
              <TabsContent value="tab1" className="mt-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium">Example Code</h4>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => copyToClipboard(codeExamples.apiExample, 'api')}
                    >
                      {copiedCode === 'api' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                  <div className="h-80 rounded-lg overflow-hidden">
                    <MonacoEditor
                      height="100%"
                      language="javascript"
                      theme="vs-dark"
                      value={codeExamples.apiExample}
                      options={{
                        readOnly: true,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        fontSize: 14,
                        padding: { top: 10, bottom: 10 }
                      }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground mt-2">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit.
                  </p>
                </div>
              </TabsContent>
              
              <TabsContent value="tab2" className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. 
                  Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.
                </p>
              </TabsContent>
              
              <TabsContent value="tab3" className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Duis aute irure dolor in reprehenderit in voluptate velit esse cillum 
                  dolore eu fugiat nulla pariatur.
                </p>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}