import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrganization } from '@clerk/nextjs'

interface A2ANode {
  id: string
  name: string
  type: 'coordinator' | 'worker' | 'standalone'
  status: 'active' | 'inactive' | 'error'
  metrics?: {
    messagesProcessed: number
    avgResponseTime: number
    errorRate: number
  }
}

interface A2AEdge {
  source: string
  target: string
  weight: number
  messageCount: number
  lastActivity?: string
}

interface A2ANetworkData {
  nodes: A2ANode[]
  edges: A2AEdge[]
  metadata: {
    totalMessages: number
    activeConnections: number
    lastUpdated: string
  }
}

// Fetch A2A network topology
export function useA2ANetwork() {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-network', organization?.id],
    queryFn: async () => {
      const response = await fetch('/api/a2a/network')
      if (!response.ok) {
        throw new Error('Failed to fetch A2A network')
      }
      return response.json() as Promise<A2ANetworkData>
    },
    enabled: !!organization?.id,
    staleTime: 60 * 1000, // 1 minute
    gcTime: 10 * 60 * 1000, // 10 minutes
    refetchInterval: 30 * 1000, // Refresh every 30 seconds for live updates
  })
}

// Fetch detailed metrics for a specific agent in the network
export function useA2AAgentMetrics(agentId: string) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-metrics', organization?.id, agentId],
    queryFn: async () => {
      const response = await fetch(`/api/a2a/agents/${agentId}/metrics`)
      if (!response.ok) {
        throw new Error('Failed to fetch agent metrics')
      }
      return response.json()
    },
    enabled: !!organization?.id && !!agentId,
    staleTime: 30 * 1000, // 30 seconds
    refetchInterval: 15 * 1000, // Update every 15 seconds
  })
}

// Fetch communication logs between agents
export function useA2ACommunicationLogs(sourceId?: string, targetId?: string) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-logs', organization?.id, sourceId, targetId],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (sourceId) params.append('source', sourceId)
      if (targetId) params.append('target', targetId)
      
      const response = await fetch(`/api/a2a/logs?${params}`)
      if (!response.ok) {
        throw new Error('Failed to fetch communication logs')
      }
      return response.json()
    },
    enabled: !!organization?.id,
    staleTime: 30 * 1000, // 30 seconds
  })
}

// Update agent relationships (e.g., add/remove connections)
export function useUpdateA2ARelationship() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async ({ 
      action, 
      sourceId, 
      targetId 
    }: { 
      action: 'connect' | 'disconnect'
      sourceId: string
      targetId: string 
    }) => {
      const response = await fetch('/api/a2a/relationships', {
        method: action === 'connect' ? 'POST' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId, targetId }),
      })
      
      if (!response.ok) {
        throw new Error(`Failed to ${action} agents`)
      }
      
      return response.json()
    },
    onSuccess: () => {
      // Invalidate network data to refresh the visualization
      queryClient.invalidateQueries({ queryKey: ['a2a-network', organization?.id] })
    },
  })
}

// Fetch network analytics (historical data)
export function useA2AAnalytics(timeRange: '1h' | '24h' | '7d' | '30d' = '24h') {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['a2a-analytics', organization?.id, timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/a2a/analytics?range=${timeRange}`)
      if (!response.ok) {
        throw new Error('Failed to fetch network analytics')
      }
      return response.json()
    },
    enabled: !!organization?.id,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  })
}

// Trigger network refresh (useful for force-updating the visualization)
export function useRefreshA2ANetwork() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return () => {
    queryClient.invalidateQueries({ queryKey: ['a2a-network', organization?.id] })
    queryClient.invalidateQueries({ queryKey: ['a2a-metrics', organization?.id] })
    queryClient.invalidateQueries({ queryKey: ['a2a-analytics', organization?.id] })
  }
}

// Export network data (for visualization tools)
export function useExportA2ANetwork() {
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (format: 'json' | 'graphml' | 'gexf' = 'json') => {
      const response = await fetch(`/api/a2a/export?format=${format}`)
      
      if (!response.ok) {
        throw new Error('Failed to export network data')
      }
      
      if (format === 'json') {
        return response.json()
      }
      
      // For other formats, return as blob
      return response.blob()
    },
  })
}