import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrganization } from '@clerk/nextjs'
import { Agent, AgentGeneratorConfig } from '@/types/agent-generator'
import { agentAPI } from '@/lib/api-client'

// Fetch all agents for the current organization
export function useAgents() {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['agents', organization?.id],
    queryFn: async () => {
      const response = await fetch('/api/agents')
      if (!response.ok) {
        throw new Error('Failed to fetch agents')
      }
      return response.json()
    },
    enabled: !!organization?.id, // Only run query if org is available
    staleTime: 30 * 1000, // Consider data fresh for 30 seconds
    gcTime: 5 * 60 * 1000, // Keep in cache for 5 minutes
  })
}

// Fetch a single agent
export function useAgent(agentId: string) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['agents', organization?.id, agentId],
    queryFn: async () => {
      const response = await fetch(`/api/agents/${agentId}`)
      if (!response.ok) {
        throw new Error('Failed to fetch agent')
      }
      return response.json()
    },
    enabled: !!organization?.id && !!agentId,
    staleTime: 30 * 1000,
  })
}

// Create a new agent
export function useCreateAgent() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (config: AgentGeneratorConfig) => {
      const response = await fetch('/api/agents/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to create agent')
      }
      
      return response.json()
    },
    onSuccess: (data) => {
      // Invalidate and refetch agents list
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id] })
      
      // Optionally, add the new agent to the cache immediately
      queryClient.setQueryData(['agents', organization?.id, data.agent?.id], data.agent)
    },
  })
}

// Update an agent
export function useUpdateAgent(agentId: string) {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (updates: Partial<Agent>) => {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })
      
      if (!response.ok) {
        throw new Error('Failed to update agent')
      }
      
      return response.json()
    },
    onMutate: async (updates) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['agents', organization?.id, agentId] })
      
      // Snapshot the previous value
      const previousAgent = queryClient.getQueryData(['agents', organization?.id, agentId])
      
      // Optimistically update to the new value
      queryClient.setQueryData(['agents', organization?.id, agentId], (old: any) => ({
        ...old,
        ...updates,
      }))
      
      // Return a context object with the snapshotted value
      return { previousAgent }
    },
    onError: (err, updates, context) => {
      // If the mutation fails, use the context returned from onMutate to roll back
      if (context?.previousAgent) {
        queryClient.setQueryData(
          ['agents', organization?.id, agentId],
          context.previousAgent
        )
      }
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id] })
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id, agentId] })
    },
  })
}

// Delete an agent
export function useDeleteAgent() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (agentId: string) => {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'DELETE',
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete agent')
      }
      
      return response.json()
    },
    onSuccess: (_, agentId) => {
      // Remove from cache
      queryClient.removeQueries({ queryKey: ['agents', organization?.id, agentId] })
      
      // Invalidate agents list
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id] })
    },
  })
}

// Validate agent configuration
export function useValidateAgent() {
  return useMutation({
    mutationFn: async (config: AgentGeneratorConfig) => {
      const response = await fetch('/api/agents/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw error
      }
      
      return response.json()
    },
  })
}

// Deploy agent to ADK
export function useDeployAgent() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async ({ 
      agentId, 
      config 
    }: { 
      agentId?: string, 
      config?: AgentGeneratorConfig 
    }) => {
      // If config is provided, create and deploy in one step
      if (config) {
        const response = await fetch('/api/agents/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...config,
            deploy_immediately: true,
            deployment_target: 'adk'
          }),
        })
        
        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || 'Failed to deploy agent')
        }
        
        return response.json()
      }
      
      // Otherwise, deploy existing agent
      const response = await fetch(`/api/agents/${agentId}/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'adk' }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to deploy agent')
      }
      
      return response.json()
    },
    onSuccess: (data) => {
      // Invalidate queries to refetch with new deployment status
      queryClient.invalidateQueries({ queryKey: ['agents', organization?.id] })
      
      if (data.agent?.id) {
        queryClient.invalidateQueries({ 
          queryKey: ['agents', organization?.id, data.agent.id] 
        })
      }
    },
  })
}

// Fetch agent deployment status (with polling)
export function useAgentStatus(agentId: string, enabled = true) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['agent-status', organization?.id, agentId],
    queryFn: async () => {
      const response = await fetch(`/api/agents/${agentId}/status`)
      if (!response.ok) {
        throw new Error('Failed to fetch agent status')
      }
      return response.json()
    },
    enabled: !!organization?.id && !!agentId && enabled,
    refetchInterval: (data: any) => {
      // Poll every 5 seconds if deployment is in progress
      if (data?.status === 'generating' || data?.status === 'deploying' || data?.status === 'pending') {
        return 5000
      }
      // Otherwise, poll every 30 seconds for general status updates
      return 30000
    },
    staleTime: 5 * 1000, // Consider fresh for 5 seconds
  })
}

// Fetch deployment status using deployment_id
export function useDeploymentStatus(deploymentId: string | null, enabled = true) {
  const { organization } = useOrganization()
  
  return useQuery({
    queryKey: ['deployment-status', deploymentId],
    queryFn: async () => {
      // Call backend directly to check deployment status
      if (!deploymentId) {
        throw new Error('No deployment ID provided')
      }
      return await agentAPI.getDeploymentStatus(deploymentId)
    },
    enabled: !!deploymentId && enabled,
    refetchInterval: (data: any) => {
      // Poll every 5 seconds if deployment is in progress
      if (data?.status === 'pending' || data?.status === 'deploying') {
        return 5000
      }
      // Stop polling if deployed or failed
      if (data?.status === 'deployed' || data?.status === 'failed') {
        return false
      }
      // Otherwise don't poll
      return false
    },
    staleTime: 5 * 1000, // Consider fresh for 5 seconds
  })
}