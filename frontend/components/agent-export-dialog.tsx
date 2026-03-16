'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, FileArchive, FileCode, Rocket, Shield, Zap, Globe, ArrowRight, Check } from 'lucide-react'
import { useAuth, useOrganization } from '@clerk/nextjs'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'
import { agentAPI } from '@/lib/api-client'

interface AgentExportDialogProps {
  open: boolean
  onClose: () => void
  agentData: {
    agentId: string
    agentName: string
    package: {
      downloadUrl: string
      dockerfileUrl: string
      format: string
      sizeBytes: number
      expiresAt: string
    }
    config: any
  }
}

export function AgentExportDialog({ open, onClose, agentData }: AgentExportDialogProps) {
  const [isDeploying, setIsDeploying] = useState(false)
  const { isSignedIn } = useAuth()
  const { organization } = useOrganization()
  const router = useRouter()

  const handleDownload = (url: string, filename: string) => {
    // Create a temporary anchor element to trigger download
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    
    toast.success(`Downloading ${filename}`)
  }

  const handleDeploy = async () => {
    if (!isSignedIn) {
      toast.error('Please sign in to deploy your agent')
      router.push('/sign-in?redirect_url=/dashboard/agents')
      return
    }

    if (!organization) {
      toast.error('Please select an organization')
      return
    }

    setIsDeploying(true)

    try {
      // Call backend deployment service directly
      const result = await agentAPI.deployAgent({
        agentId: agentData.agentId,
        agentName: agentData.agentName,
        packageUrl: agentData.package.downloadUrl,
        organizationId: organization.id
      })
      
      // Store deployment ID for status polling
      if (result.deploymentId) {
        sessionStorage.setItem('latest_deployment_id', result.deploymentId)
        sessionStorage.setItem(`deployment_${agentData.agentId}`, result.deploymentId)
      }
      
      toast.success('Agent deployment started! This will take 3-5 minutes.')
      
      // Redirect to dashboard to monitor deployment
      router.push(`/dashboard/agents?deployment=${result.deploymentId}`)
      onClose()
    } catch (error) {
      console.error('Deployment error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to deploy agent')
    } finally {
      setIsDeploying(false)
    }
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Your Agent is Ready!</DialogTitle>
          <DialogDescription>
            Download your agent package or deploy it instantly to ADK.build
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 md:grid-cols-2 mt-6">
          {/* Download Options */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Download Options</h3>
            
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <FileArchive className="h-5 w-5 text-blue-600" />
                  <CardTitle className="text-base">Agent Package (ZIP)</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pb-3">
                <CardDescription>
                  Complete agent package with all dependencies
                  <div className="text-xs text-muted-foreground mt-1">
                    Size: {formatFileSize(agentData.package.sizeBytes)}
                  </div>
                </CardDescription>
              </CardContent>
              <CardFooter>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full"
                  onClick={() => handleDownload(agentData.package.downloadUrl, `${agentData.agentName}.zip`)}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download ZIP
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <FileCode className="h-5 w-5 text-purple-600" />
                  <CardTitle className="text-base">Dockerfile</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="pb-3">
                <CardDescription>
                  Production-ready container configuration
                </CardDescription>
              </CardContent>
              <CardFooter>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full"
                  onClick={() => handleDownload(agentData.package.dockerfileUrl, `${agentData.agentName}.dockerfile`)}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download Dockerfile
                </Button>
              </CardFooter>
            </Card>

            <p className="text-xs text-muted-foreground">
              Downloads expire in 24 hours. Deploy to ADK.build for permanent hosting.
            </p>
          </div>

          {/* Deploy to ADK.build Card */}
          <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Rocket className="h-6 w-6 text-primary" />
                <CardTitle>Deploy to ADK.build</CardTitle>
              </div>
              <CardDescription>
                Instantly deploy your agent and start chatting. Get a dedicated HTTPS endpoint you can integrate anywhere.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Features */}
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <Globe className="h-4 w-4 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Public API Endpoint</p>
                    <p className="text-xs text-muted-foreground">
                      https://agent.adk.build/{organization?.slug || 'your-org'}/{agentData.agentName}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-2">
                  <Zap className="h-4 w-4 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Instant Deployment</p>
                    <p className="text-xs text-muted-foreground">
                      Zero configuration required. Live in seconds.
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-2">
                  <Shield className="h-4 w-4 text-primary mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Secure & Scalable</p>
                    <p className="text-xs text-muted-foreground">
                      Built-in authentication and auto-scaling.
                    </p>
                  </div>
                </div>
              </div>

              {/* Pricing */}
              <div className="rounded-lg bg-background/60 p-3 space-y-2">
                <p className="text-sm font-medium">Free Tier Includes:</p>
                <ul className="space-y-1 text-xs text-muted-foreground">
                  <li className="flex items-center gap-1">
                    <Check className="h-3 w-3 text-green-600" />
                    10,000 API calls per month
                  </li>
                  <li className="flex items-center gap-1">
                    <Check className="h-3 w-3 text-green-600" />
                    Automatic SSL certificates
                  </li>
                  <li className="flex items-center gap-1">
                    <Check className="h-3 w-3 text-green-600" />
                    Global CDN distribution
                  </li>
                </ul>
              </div>
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full" 
                size="lg"
                onClick={handleDeploy}
                disabled={isDeploying}
              >
                {isDeploying ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent mr-2" />
                    Deploying...
                  </>
                ) : (
                  <>
                    Deploy to ADK.build
                    <ArrowRight className="h-4 w-4 ml-2" />
                  </>
                )}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  )
}