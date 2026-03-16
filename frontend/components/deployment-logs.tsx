'use client'

import { useEffect, useState } from 'react'
import { Card } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Loader2, CheckCircle2, XCircle, AlertCircle, Clock, Package, Container, Cloud, Download } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LogEntry {
  timestamp: string
  event_type: string
  message: string
  severity: 'INFO' | 'WARNING' | 'ERROR'
  metadata?: {
    deployment_id?: string
    agent_name?: string
    duration_seconds?: number
    error?: string
    package_size_mb?: number
    file_count?: number
    engine_id?: string
  }
}

interface DeploymentLogsProps {
  deploymentId: string
  className?: string
  autoRefresh?: boolean
}

const eventIcons: Record<string, React.ReactNode> = {
  generation_request: <Clock className="h-4 w-4" />,
  generation_started: <Package className="h-4 w-4" />,
  generation_completed: <CheckCircle2 className="h-4 w-4" />,
  container_build_started: <Container className="h-4 w-4" />,
  container_build_completed: <Container className="h-4 w-4" />,
  container_push_started: <Cloud className="h-4 w-4" />,
  container_push_completed: <Cloud className="h-4 w-4" />,
  vertex_deployment_started: <Cloud className="h-4 w-4" />,
  deployment_completed: <CheckCircle2 className="h-4 w-4" />,
  deployment_failed: <XCircle className="h-4 w-4" />,
  agent_queried: <AlertCircle className="h-4 w-4" />,
  package_downloaded: <Download className="h-4 w-4" />
}

const eventColors: Record<string, string> = {
  generation_request: 'text-blue-600',
  generation_started: 'text-blue-600',
  generation_completed: 'text-green-600',
  container_build_started: 'text-purple-600',
  container_build_completed: 'text-purple-600',
  container_push_started: 'text-indigo-600',
  container_push_completed: 'text-indigo-600',
  vertex_deployment_started: 'text-orange-600',
  deployment_completed: 'text-green-600',
  deployment_failed: 'text-red-600',
  agent_queried: 'text-gray-600',
  package_downloaded: 'text-gray-600'
}

const severityColors: Record<string, string> = {
  INFO: 'bg-blue-100 text-blue-800',
  WARNING: 'bg-yellow-100 text-yellow-800',
  ERROR: 'bg-red-100 text-red-800'
}

export function DeploymentLogs({ deploymentId, className, autoRefresh = true }: DeploymentLogsProps) {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchLogs = async () => {
    try {
      const response = await fetch(`/api/deployments/${deploymentId}/logs`)
      if (!response.ok) {
        throw new Error('Failed to fetch logs')
      }
      const data = await response.json()
      setLogs(data.logs || [])
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load logs')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()

    if (autoRefresh) {
      const interval = setInterval(fetchLogs, 5000) // Refresh every 5 seconds
      return () => clearInterval(interval)
    }
  }, [deploymentId, autoRefresh])

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp)
    return date.toLocaleTimeString('en-US', { 
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3
    })
  }

  const formatDuration = (seconds?: number) => {
    if (!seconds) return ''
    if (seconds < 60) return `${seconds.toFixed(1)}s`
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}m ${remainingSeconds.toFixed(0)}s`
  }

  const formatMessage = (log: LogEntry) => {
    let message = log.message
    
    if (log.metadata?.duration_seconds) {
      message += ` (${formatDuration(log.metadata.duration_seconds)})`
    }
    
    if (log.metadata?.package_size_mb) {
      message += ` - ${log.metadata.package_size_mb.toFixed(1)}MB`
    }
    
    if (log.metadata?.file_count) {
      message += ` - ${log.metadata.file_count} files`
    }
    
    if (log.metadata?.engine_id) {
      message += ` - Engine: ${log.metadata.engine_id}`
    }
    
    return message
  }

  if (loading) {
    return (
      <Card className={cn("p-4", className)}>
        <div className="flex items-center justify-center h-48">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className={cn("p-4", className)}>
        <div className="flex items-center justify-center h-48 text-red-600">
          <XCircle className="h-5 w-5 mr-2" />
          <span>{error}</span>
        </div>
      </Card>
    )
  }

  return (
    <Card className={cn("p-4", className)}>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Deployment Logs</h3>
        <Badge variant="outline" className="text-xs">
          {logs.length} events
        </Badge>
      </div>
      
      <ScrollArea className="h-64 w-full">
        <div className="space-y-2 pr-4">
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No logs available yet
            </p>
          ) : (
            logs.map((log, index) => (
              <div 
                key={index}
                className={cn(
                  "flex items-start gap-3 text-xs font-mono",
                  log.severity === 'ERROR' && "bg-red-50 dark:bg-red-950/20 p-2 rounded"
                )}
              >
                <span className="text-muted-foreground whitespace-nowrap">
                  {formatTimestamp(log.timestamp)}
                </span>
                
                <span className={cn("mt-0.5", eventColors[log.event_type] || 'text-gray-600')}>
                  {eventIcons[log.event_type] || <AlertCircle className="h-4 w-4" />}
                </span>
                
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant="secondary" 
                      className={cn("text-xs px-1.5 py-0", severityColors[log.severity])}
                    >
                      {log.severity}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {log.event_type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  
                  <p className={cn(
                    "leading-relaxed",
                    log.severity === 'ERROR' && "text-red-600 dark:text-red-400"
                  )}>
                    {formatMessage(log)}
                  </p>
                  
                  {log.metadata?.error && (
                    <p className="text-red-600 dark:text-red-400 mt-1">
                      Error: {log.metadata.error}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>
    </Card>
  )
}