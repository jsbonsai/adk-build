// Direct API client for calling backend services from the browser
// Updated with URGENT production endpoints and API key

const API_KEY = 'REDACTED_API_KEY';
const GENERATOR_BASE = 'https://api.adk.build';
const AGENT_BASE = 'https://agent.adk.build';

// Convert HTTPS storage URL to GCS format
function convertToGcsUrl(httpsUrl: string): string {
  if (httpsUrl.includes('storage.googleapis.com/')) {
    return httpsUrl.replace('https://storage.googleapis.com/', 'gs://');
  }
  return httpsUrl;
}

export const agentAPI = {
  // Generate agent - calls generator service via api.adk.build
  async generateAgent(config: {
    name: string;
    description: string;
    systemPrompt?: string;
    model?: string;
    tools?: string[];
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    organizationId?: string;
    template?: string;
  }) {
    const generatorRequest = {
      name: config.name,
      description: config.description || "",
      template: config.template || 'basic',
      owner_id: config.organizationId || "anonymous",
      agent_config: {
        model: config.model || "gemini-2.0-flash",
        system_prompt: config.systemPrompt || "You are a helpful assistant",
        tools: config.tools || [],
        response_format: "text",
        temperature: config.temperature || 0.7,
        max_tokens: config.maxTokens || 1024,
        top_p: config.topP || 0.95
      }
    };

    console.log('Generating agent via api.adk.build:', generatorRequest);

    const response = await fetch(
      `${GENERATOR_BASE}/api/v1/agents/generate/frontend`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_KEY
        },
        body: JSON.stringify(generatorRequest)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Generation failed:', errorText);
      
      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please try again later.');
      }
      
      if (response.status === 401 || response.status === 403) {
        throw new Error('Authentication failed. Please check API key.');
      }
      
      throw new Error(`Failed to generate agent: ${errorText}`);
    }

    const result = await response.json();
    console.log('Agent generated:', result);
    
    // Return in expected format for frontend
    return {
      success: true,
      agentId: result.agent_id,
      agentName: result.agent_name || result.name,
      packagePath: result.package_path,
      package: {
        downloadUrl: result.package?.download_url || result.package?.cloud_storage_url || result.package_path,
        dockerfileUrl: result.dockerfile_url,
        format: result.package?.format || 'zip',
        sizeBytes: result.package?.size_bytes || 0,
        expiresAt: result.package?.expires_at
      },
      config: result.config || config
    };
  },

  // Deploy agent - calls deployment service via api.adk.build
  async deployAgent(deploymentData: {
    agentId?: string;
    agentName: string;
    packageUrl?: string;
    packagePath?: string;
    organizationId: string;
  }) {
    // Use packagePath from generator response or convert URL
    const packagePath = deploymentData.packagePath || 
                       (deploymentData.packageUrl ? convertToGcsUrl(deploymentData.packageUrl) : '');

    const deployRequest = {
      agent_name: deploymentData.agentName,
      owner_id: deploymentData.organizationId,
      package_path: packagePath
    };

    console.log('Deploying agent via api.adk.build:', deployRequest);

    const response = await fetch(
      `${GENERATOR_BASE}/api/v1/deploy`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_KEY
        },
        body: JSON.stringify(deployRequest)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Deployment failed:', errorText);
      
      if (response.status === 401 || response.status === 403) {
        throw new Error('Authentication failed. Please check API key.');
      }
      
      throw new Error(`Failed to deploy agent: ${errorText}`);
    }

    const result = await response.json();
    console.log('Deployment initiated:', result);

    return {
      success: true,
      deploymentId: result.deployment_id,
      status: result.status,
      message: result.message || 'Deployment initiated. Processing will take 2-3 minutes.'
    };
  },

  // Check deployment status
  async getDeploymentStatus(deploymentId: string) {
    console.log('Checking deployment status:', deploymentId);
    
    const response = await fetch(
      `${GENERATOR_BASE}/api/v1/deployments/${deploymentId}`,
      {
        method: 'GET',
        headers: {
          'x-api-key': API_KEY
        }
      }
    );

    if (!response.ok) {
      console.error('Failed to get deployment status');
      return {
        deployment_id: deploymentId,
        status: 'pending',
        message: 'Unable to check status. Please wait.'
      };
    }

    const status = await response.json();
    console.log('Deployment status:', status);
    
    return {
      deployment_id: deploymentId,
      status: status.status,
      engine_id: status.engine_id,
      message: status.message,
      error: status.error
    };
  },

  // Query deployed agent
  async queryAgent(orgId: string, agentName: string, query: string) {
    console.log(`Querying agent ${orgId}/${agentName}`);
    
    const response = await fetch(
      `${AGENT_BASE}/agents/${orgId}/${agentName}/query`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_KEY
        },
        body: JSON.stringify({ input: query })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Query failed:', errorText);
      throw new Error(`Failed to query agent: ${errorText}`);
    }

    return await response.json();
  },

  // Stream query for real-time responses
  async streamQuery(orgId: string, agentName: string, query: string) {
    console.log(`Stream querying agent ${orgId}/${agentName}`);
    
    const response = await fetch(
      `${AGENT_BASE}/agents/${orgId}/${agentName}/stream`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': API_KEY
        },
        body: JSON.stringify({ input: query })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Stream query failed:', errorText);
      throw new Error(`Failed to stream query: ${errorText}`);
    }

    return response; // Return response for streaming
  },

  // List available templates
  async listTemplates() {
    const response = await fetch(
      `${GENERATOR_BASE}/api/v1/info/templates`,
      {
        headers: {
          'x-api-key': API_KEY
        }
      }
    );

    if (!response.ok) {
      console.error('Failed to fetch templates');
      return { templates: [] };
    }

    return await response.json();
  },

  // List agent types
  async listAgentTypes() {
    const response = await fetch(
      `${GENERATOR_BASE}/api/v1/info/agent-types`,
      {
        headers: {
          'x-api-key': API_KEY
        }
      }
    );

    if (!response.ok) {
      console.error('Failed to fetch agent types');
      return { types: [] };
    }

    return await response.json();
  },

  // List deployed agents (when ready)
  async listAgents(organizationId: string) {
    // TODO: Implement when endpoint is ready
    console.log('Listing agents for org:', organizationId);
    
    // For now, return empty array
    return {
      agents: []
    };
  },

  // Health check
  async checkHealth() {
    const results = {
      generator: false,
      deployment: false,
      api: false
    };

    try {
      // Check api.adk.build health
      const apiHealth = await fetch(`${GENERATOR_BASE}/health`, {
        headers: { 'x-api-key': API_KEY }
      });
      const healthData = await apiHealth.json();
      results.api = healthData.status === 'healthy';
      results.generator = results.api;
      results.deployment = results.api;
      console.log('API health:', healthData);
    } catch (e) {
      console.error('API health check failed:', e);
    }

    return results;
  }
};