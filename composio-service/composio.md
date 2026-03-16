---
title: Welcome to Composio
image:
  type: url
  value: 'https://og.composio.dev/api/og?title=Welcome%20to%20Composio'
keywords: ''
hide-nav-links: false
---

<Frame>
  <img src="file:f4c8b2e6-eb7d-4527-b5c6-b2fecce70e94" alt="Composio introduction image" />
</Frame>

Composio is the fastest way to enable your AI agents to take real-world actions—without dealing with individual API integrations, authentication flows, or complex tool formatting.

- **Access 3000+ tools** out of the box across popular apps like Slack, GitHub, Notion, and more. [Browse tools →](/tools/)
- **Enforce strict access and data controls** with [fine-grained permissions](/docs/authenticating-tools) for each tool and user.
- **Trigger agents and workflows** using [external events](/docs/using-triggers) (e.g., new message in Slack, new issue in GitHub).
- **Customize tools** for your proprietary APIs or internal functions via [modifiers](/docs/modifiers/schema-modifiers).
- **Integrate seamlessly** with frameworks like OpenAI, Anthropic, LangChain, Vercel AI SDK, and more.
- **Enhance reliability** with [input/output processing hooks](/docs/modifiers/before-execution) to clean or transform data on the fly.

No more writing dozens of bespoke integrations. Composio handles auth, tool normalization, and execution—so your agents can focus on reasoning, not plumbing.

**We even optimize tool calls automatically for better accuracy—free of cost.**
---
title: Composio MCP Servers
subtitle: >-
  Transform any app into an MCP server with powerful tools and seamless
  authentication
image:
  type: url
  value: 'https://og.composio.dev/api/og?title=Composio%20MCP%20Servers'
keywords: 'MCP, Model Context Protocol, AI tools, authentication, SDK'
hide-nav-links: true
---

[Model Context Protocol](https://modelcontextprotocol.io/introduction) (MCP) is an open protocol that standardizes how LLM-powered applications provide _tools_ and relevant context to the underlying models.

The protocol follows a client-server model, where the MCP server provides the tools and context to the MCP client.

**Composio MCP Servers** make all [Composio tools](/tools) available through this standardized protocol, enabling seamless integration with any MCP-compatible client.

## ✨ Key Features

Our MCP SDK features an intuitive, powerful, and developer-friendly API:

- **⚡ Streamlined Authentication** - Simplified user auth flows with better error handling
- **📊 Real-time Connection Monitoring** - Check user authentication status before using servers
- **🛠 Enhanced Tool Management** - Fine-grained control over which tools are available
- **Tool Limiting** - Restrict which tools are available per user or context
- **TypeScript Support** - Full type safety and autocomplete, python support to come soon.


## 🚀 Getting Started

Choose your path based on your role:

### For End Users
If you are an individual looking to use composio mcp servers directly for yourself, this is all you have todo.

1. Visit [mcp.composio.dev](https://mcp.composio.dev) 
2. Click on any app that you want the MCP server for.
3. Use with Claude Desktop, Cursor, or any MCP client

### For Developers  
If you are looking to build on top of composio MCP servers, have granual control over MCP servers and manage it seperately for each of your users - you can simply follow the below guide.

<Steps>
  <Step title="Install the SDK">
    ```bash
    npm install @composio/core
    ```
  </Step>
  <Step title="Create your first server">
    ```typescript
    import { Composio } from '@composio/core';

    const composio = new Composio({
      apiKey: process.env.COMPOSIO_API_KEY,
    });

    const mcpServer = await composio.mcp.create({
      name: "personal-gmail-server",
      serverConfig: [
        {
          authConfigId: "your_auth_config_id",
          allowedTools: ["GMAIL_FETCH_EMAILS"]
        }
      ],
      options: {
        isChatAuth: true
      }
    });
    ```
  </Step>
  <Step title="Generate user-specific URLs">
    ```typescript
    // Check if user is authenticated
    const status = await composio.mcp.getUserConnectionStatus({
      id: mcpServer.id,
      userId: "user@example.com"
    });

    if (status.connected) {
      const urls = await mcpServer.getServer({
        userId: "user@example.com"
      });
      console.log("Ready to use:", urls);
    }
    ```
  </Step>
</Steps>

## 🏗 Architecture Overview

```mermaid
graph TB
    A[Your Application] --> B[Composio SDK]
    B --> C[MCP Server]
    C --> D[Tools & Authentication]
    E[MCP Clients] --> C
    E --> F[Claude Desktop]
    E --> G[Cursor IDE] 
    E --> H[Custom Clients]
    
    style C fill:#4762DA,color:#fff
    style B fill:#9EB6FF,color:#000
```

1. **Your Application** creates and manages MCP servers via the Composio SDK
2. **MCP Servers** expose your chosen tools with proper authentication
3. **MCP Clients** (Claude, Cursor, etc.) connect to servers and use tools
4. **Users** interact with tools through their preferred MCP client

## 📚 Documentation Structure

<Cards>
  <Card title="Developer Guide" href="/docs/mcp-developers" icon="code">
    Step-by-step guide to creating and managing MCP servers
  </Card>
  <Card title="Provider Examples" href="/docs/mcp-providers" icon="layers">
    Framework-specific implementations for Anthropic, OpenAI, Mastra, and more
  </Card>
  <Card title="Partner Program" href="/docs/mcp-partner-api" icon="handshake">
    Enterprise integration options and white-label solutions
  </Card>
</Cards>

## 🔗 Quick Links

- **[Complete API Guide](/docs/mcp/introduction)** - Learn all the methods and patterns
- **[Tool Catalog](/tools)** - Browse 1000+ available tools
- **[Dashboard](https://platform.composio.dev)** - Manage servers and auth configs
- **[API Reference](/api-reference/mcp)** - Complete endpoint documentation

<Tip>
Need help getting started? Reach out on [Slack](https://composio.dev/slack) or [email](mailto:support@composio.dev) - our team is here to help!
</Tip>

---
title: MCP Servers for developers
subtitle: Guide to create and manage MCP servers
image:
  type: url
  value: 'https://og.composio.dev/api/og?title=MCP%20Servers%20for%20developers'
keywords: ''
hide-nav-links: true
---

<iframe width="100%" height="420" style="border-radius: 12px" src="https://www.youtube.com/embed/kp9CQboTUvs?si=ZgXTlIAe_RCtNk6z" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>

Composio MCP lets you build custom MCP servers that your users can connect to and use to perform actions.
You can manage these servers via our [Dashboard](https://platform.composio.dev), or use the [SDK/API](/api-reference/mcp) for greater control and flexibility.

<Note>
The MCP SDK has been updated to use positional parameters instead of object parameters for better performance and simpler usage. All examples below reflect the latest API structure.
</Note>

## Creating MCP Servers and Onboarding End Users
<Steps>
  <Step title="Configure Authentication">
    - **Create and Configure Toolkit permissions:**
      - Select the specific scopes and permissions your integration requires for each connected application. This ensures your MCP server has the right level of access.
      - Check this guide on what auth config is and how to configue it - [Auth Config setup guide](/docs/custom-auth-configs)

    - **Customize the authentication experience (Optional):**
      - Create a seamless, branded experience by providing your own OAuth credentials and customizing the consent screens.
      - Learn more here - [Custom auth configs](/docs/custom-auth-configs)
  </Step>
  <Step title="Create and configure an MCP server">
    
    ```typescript
    import { Composio } from '@composio/core';

    const composio = new Composio({
      apiKey: process.env.COMPOSIO_API_KEY,
    });

    // Create an MCP server with the new API structure
    const mcpConfig = await composio.mcp.create(
      "Gmail MCP Server",
      [
        {
          authConfigId: "ac_auth_12", // Your auth config ID
          allowedTools: [
            "GMAIL_FETCH_EMAILS",
            "GMAIL_CREATE_EMAIL_DRAFT",
            "GMAIL_SEND_EMAIL"
          ]
        }
      ],
      {
        isChatAuth: true // Enable chat-based authentication
      }
    );

    console.log(`✅ MCP server created: ${mcpConfig.id}`);
    console.log(`🔧 Available toolkits: ${mcpConfig.toolkits.join(", ")}`);
    ```
  </Step>
  <Step title="Generate server URLs for users">
    **Using the SDK:**
    ```typescript
    // Get server URLs for a specific user
    const serverUrls = await composio.mcp.getServer(
      mcpConfig.id,
      "user123@example.com"
    );

    console.log("Server URLs:", serverUrls);
    ```

    **Using the server ID (from create response):**
    ```typescript
    // Get server URLs using the created server ID
    const serverUrls = await composio.mcp.getServer(
      mcpConfig.id,
      "user123@example.com"
    );
    ```
  </Step>
  <Step title="Client applications connect to the server">
    The generated server URLs can be used directly by MCP clients. The URLs automatically handle user authentication and tool access based on your server configuration.

    **Example server URL structure:**
    ```
    https://mcp.composio.dev/composio/server/<UUID>/mcp?user_id=user123@example.com
    ```

    **Optional query parameters:**
    | Query param | Purpose |
    |-------------|---------|
    | `user_id` | Bind the session to a user identifier from your app |
    | `connected_account_id` | Pin the session to a specific Composio connected account |
    | `include_composio_helper_actions=true` | Include helper tools for agent-guided authentication |
  </Step>
</Steps>

## Managing MCP Servers

### Check User Connection Status

Before using an MCP server, you can check if a user has the necessary connected accounts:

```typescript
// Check if a user has connected accounts for all required toolkits
const connectionStatus = await composio.mcp.getUserConnectionStatus(
  "user123@example.com",
  mcpConfig.id
);

console.log("Overall connection status:", connectionStatus.connected);
console.log("Individual toolkit status:", connectionStatus.connectedToolkits);

// Handle missing connections
if (!connectionStatus.connected) {
  Object.entries(connectionStatus.connectedToolkits).forEach(([toolkit, status]) => {
    if (!status.connected) {
      console.log(`❌ ${toolkit} not connected`);
      // Guide user through authentication
    }
  });
}
```

### Find Servers by Name

```typescript
// Retrieve a server by its name
const serverDetails = await composio.mcp.getByName("Gmail MCP Server");
console.log("Server details:", serverDetails);
```

### List All Servers

```typescript
// List servers with filtering options
const servers = await composio.mcp.list({
  page: 1,
  limit: 10,
  toolkits: ["gmail", "slack"], // Filter by toolkits
  name: "production" // Filter by name
});

console.log("Found servers:", servers.items);
```

### Update Server Configuration

```typescript
// Update an existing server (uses traditional API signature)
const updatedServer = await composio.mcp.update(
  "server-uuid",
  "Updated Gmail Server",
  [
    {
      toolkit: "gmail",
      authConfigId: "ac_new_auth_config",
      allowedTools: ["GMAIL_FETCH_EMAILS", "GMAIL_SEND_EMAIL"]
    }
  ],
  { isChatAuth: true }
);
```

## Authentication Configuration

### Option 1: Pre-authenticate Users (Recommended)

Authenticate users upfront via the Composio SDK/API before they use the MCP server:

```typescript
// Check what authentication is needed
const authParams = await composio.mcp.getConnectionParams(
  mcpConfig.id,
  "gmail"
);

// Initiate authentication for a user
const authRequest = await composio.mcp.authorize(
  "user123@example.com",
  mcpConfig.id,
  "gmail"
);

if (authRequest.redirectUrl) {
  console.log("Please complete authentication:", authRequest.redirectUrl);
}
```

### Option 2: Agent-guided Authentication

Let the agent authenticate users on-demand by including helper actions:

```typescript
const serverUrls = await composio.mcp.getServer(
  mcpConfig.id,
  "user123@example.com"
);

// The server URLs will include helper actions that guide users through authentication
```

<Tip>
Pre-authentication is recommended for production applications as it provides better user experience and more predictable behavior.
</Tip>

## Best Practices

1. **Use meaningful server names** - This helps with organization and makes servers easier to find.
2. **Limit tools appropriately** - Only include the tools your users actually need.
3. **Check connection status** - Always verify user authentication before using server URLs.
4. **Handle authentication gracefully** - Provide clear instructions when users need to authenticate.
5. **Use the server ID** - Store the server ID from the create response for generating URLs.

<Warning>
SSE support is deprecated. If you're using `/sse` endpoints or `transport=sse` query parameters, migrate to the standard `/mcp` endpoints.
</Warning>

### Configuring Authentication
You or your users need to authenticate against an app to use its MCP server through Composio. This can be done in two ways:

* Authenticate users upfront via the Composio SDK/API. Follow [custom auth configs](/docs/custom-auth-configs) to learn how to connect users. This is recommended for most use cases.
* Let the agent authenticate users on demand. Passing `include_composio_helper_actions=true` in the URL will include Composio's helper actions, and the agent will guide the user through authentication on demand.
