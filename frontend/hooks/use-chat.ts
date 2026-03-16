import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { useOrganization } from '@clerk/nextjs'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: string
  metadata?: any
}

interface Conversation {
  id: string
  agentId: string
  title: string
  lastMessage?: string
  lastMessageAt?: string
  createdAt: string
  messageCount: number
}

// Fetch conversations for an agent with infinite scroll
export function useConversations(agentId: string) {
  const { organization } = useOrganization()
  
  return useInfiniteQuery({
    queryKey: ['conversations', organization?.id, agentId],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await fetch(
        `/api/agents/${agentId}/conversations?page=${pageParam}&limit=20`
      )
      if (!response.ok) {
        throw new Error('Failed to fetch conversations')
      }
      return response.json()
    },
    getNextPageParam: (lastPage, pages) => {
      // Return next page number or undefined if no more pages
      if (lastPage.hasMore) {
        return pages.length + 1
      }
      return undefined
    },
    enabled: !!organization?.id && !!agentId,
    staleTime: 60 * 1000, // 1 minute
  })
}

// Fetch messages for a conversation with infinite scroll
export function useConversationMessages(conversationId: string) {
  const { organization } = useOrganization()
  
  return useInfiniteQuery({
    queryKey: ['messages', organization?.id, conversationId],
    initialPageParam: '',
    queryFn: async ({ pageParam }) => {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages?cursor=${pageParam || ''}&limit=50`
      )
      if (!response.ok) {
        throw new Error('Failed to fetch messages')
      }
      return response.json()
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    getPreviousPageParam: (firstPage) => firstPage.previousCursor,
    enabled: !!organization?.id && !!conversationId,
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 10 * 60 * 1000, // 10 minutes
  })
}

// Send a message to an agent
export function useSendMessage(agentId: string, conversationId?: string) {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async ({ message, stream = true }: { message: string, stream?: boolean }) => {
      const response = await fetch(`/api/agents/${agentId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          conversationId,
          stream,
        }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to send message')
      }
      
      // Handle streaming response
      if (stream && response.body) {
        return response.body
      }
      
      return response.json()
    },
    onMutate: async ({ message }) => {
      // Add optimistic user message immediately
      const userMessage: ChatMessage = {
        id: `temp-${Date.now()}`,
        role: 'user',
        content: message,
        timestamp: new Date().toISOString(),
      }
      
      // Update cache optimistically
      if (conversationId) {
        queryClient.setQueryData(
          ['messages', organization?.id, conversationId],
          (old: any) => {
            if (!old) return old
            return {
              ...old,
              pages: old.pages.map((page: any, index: number) => {
                if (index === 0) {
                  return {
                    ...page,
                    messages: [userMessage, ...page.messages],
                  }
                }
                return page
              }),
            }
          }
        )
      }
      
      return { userMessage }
    },
    onSuccess: () => {
      // Invalidate conversations list to update last message
      queryClient.invalidateQueries({ 
        queryKey: ['conversations', organization?.id, agentId] 
      })
    },
  })
}

// Create a new conversation
export function useCreateConversation(agentId: string) {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async (title?: string) => {
      const response = await fetch(`/api/agents/${agentId}/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title || 'New Conversation' }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to create conversation')
      }
      
      return response.json()
    },
    onSuccess: () => {
      // Invalidate conversations list
      queryClient.invalidateQueries({ 
        queryKey: ['conversations', organization?.id, agentId] 
      })
    },
  })
}

// Delete a conversation
export function useDeleteConversation() {
  const queryClient = useQueryClient()
  const { organization } = useOrganization()
  
  return useMutation({
    mutationFn: async ({ conversationId, agentId }: { conversationId: string, agentId: string }) => {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE',
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete conversation')
      }
      
      return response.json()
    },
    onSuccess: (_, { conversationId, agentId }) => {
      // Remove from cache
      queryClient.removeQueries({ 
        queryKey: ['messages', organization?.id, conversationId] 
      })
      
      // Invalidate conversations list
      queryClient.invalidateQueries({ 
        queryKey: ['conversations', organization?.id, agentId] 
      })
    },
  })
}

// Clear conversation cache (useful for logout or org switch)
export function useClearChatCache() {
  const queryClient = useQueryClient()
  
  return () => {
    queryClient.removeQueries({ queryKey: ['conversations'] })
    queryClient.removeQueries({ queryKey: ['messages'] })
  }
}