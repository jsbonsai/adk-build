API Reference
MCP
List MCP servers with optional filters and pagination
GET
https://backend.composio.dev/api/v3/mcp/servers
GET
/api/v3/mcp/servers

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
mcps = client.mcp.list()
print(mcps.current_page)
Try it

200
Retrieved

{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "GitHub Integration Server",
      "auth_config_ids": [
        "auth_cfg_abc123def456",
        "auth_cfg_xyz789"
      ],
      "allowed_tools": [
        "github-issues",
        "github-repos"
      ],
      "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
      "toolkits": [
        "github",
        "jira",
        "slack"
      ],
      "toolkit_icons": {
        "github": "https://assets.composio.dev/logos/github.png",
        "jira": "https://assets.composio.dev/logos/jira.png",
        "slack": "https://assets.composio.dev/logos/slack.png"
      },
      "commands": {
        "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
        "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
        "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
      },
      "updated_at": "2023-06-15T14:30:00.000Z",
      "created_at": "2023-06-10T09:15:00.000Z",
      "server_instance_count": 5,
      "managed_auth_via_composio": true
    }
  ],
  "total_pages": 5,
  "current_page": 1
}
Retrieves a paginated list of MCP servers associated with the authenticated project. Results can be filtered by name, toolkit, or authentication configuration ID. MCP servers are used to provide Model Control Protocol integration points for connecting AI assistants to your applications and services.
Headers
x-api-key
string
Required
Query parameters
name
string
Optional
Filter MCP servers by name (case-insensitive partial match)

toolkits
string
Optional
Comma-separated list of toolkit slugs to filter servers by

auth_config_ids
string
Optional
Comma-separated list of auth config IDs to filter servers by

order_by
enum
Optional
Defaults to updated_at
Field to order results by
Allowed values:
created_at
updated_at
order_direction
enum
Optional
Defaults to desc
Direction of ordering
Allowed values:
asc
desc
page_no
double
Optional
Defaults to 1
Page number for pagination (1-based)

limit
double
Optional
Defaults to 10
Number of items per page (default: 10)

Response
Successfully retrieved MCP servers. Returns a paginated list of server configurations including connection details and command instructions.
items
list of objects
Array of MCP server configurations

Show 12 properties
total_pages
double
Total number of pages in the paginated response
current_page
double
Current page number being returned
Errors

400
Get Mcp Servers Request Bad Request Error

401
Get Mcp Servers Request Unauthorized Error

403
Get Mcp Servers Request Forbidden Error

500
Get Mcp Servers Request Internal Server Error


---
API Reference
MCP
Create a new MCP server
POST
https://backend.composio.dev/api/v3/mcp/servers
POST
/api/v3/mcp/servers

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
mcp = client.mcp.create(
    auth_config_ids=["auth_cfg_abc123def456"],
    name="GitHub Integration Server",
)
print(mcp.id)
Try it

201
Basic MCP Server

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "GitHub Integration Server",
  "auth_config_ids": [
    "auth_cfg_abc123def456",
    "auth_cfg_xyz789"
  ],
  "allowed_tools": [
    "github-issues",
    "github-repos",
    "github-pull-requests"
  ],
  "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
  "toolkits": [
    "github",
    "jira",
    "slack"
  ],
  "toolkit_icons": {
    "github": "https://assets.composio.dev/logos/github.png",
    "jira": "https://assets.composio.dev/logos/jira.png",
    "slack": "https://assets.composio.dev/logos/slack.png"
  },
  "commands": {
    "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
    "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
    "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
  },
  "updated_at": "2023-06-15T14:30:00.000Z",
  "created_at": "2023-06-10T09:15:00.000Z",
  "server_instance_count": 5,
  "managed_auth_via_composio": true
}
Creates a new Model Control Protocol (MCP) server instance for the authenticated project. An MCP server provides a connection point for AI assistants to access your applications and services. The server is configured with specific authentication and tool permissions that determine what actions the connected assistants can perform.

Headers
x-api-key
string
Required
Request
This endpoint expects an object.
name
string
Required
format: "^[a-zA-Z0-9- ]+$"
>=4 characters
<=30 characters
Human-readable name to identify this MCP server instance (4-30 characters, alphanumeric, spaces, and hyphens only)

auth_config_ids
list of strings
Required
ID references to existing authentication configurations
allowed_tools
list of strings
Optional
List of tool slugs that should be allowed for this server. If not provided, all available tools for the authentication configuration will be enabled.
managed_auth_via_composio
boolean
Optional
Whether the MCP server is managed by Composio
Response
MCP server created successfully. Returns the complete server configuration including connection details and command instructions.
id
string
UUID of the MCP server instance
name
string
User-defined descriptive name for this MCP server

auth_config_ids
list of strings
ID references to the auth configurations used by this server
allowed_tools
list of strings
Array of tool slugs that this MCP server is allowed to use
mcp_url
string
URL endpoint for establishing SSE connection to this MCP server
toolkits
list of strings
Array of toolkit slugs that this MCP server is allowed to use
toolkit_icons
map from strings to strings
Object mapping each toolkit slug to its icon/logo URL for display purposes

commands
object
Set of command line instructions for connecting various clients to this MCP server

Show 3 properties
updated_at
string
Date and time when this server configuration was last modified
created_at
string
Date and time when this server was initially created
server_instance_count
double
Total count of active user instances connected to this server
managed_auth_via_composio
boolean
Whether the MCP server is managed by Composio
Errors

400
Post Mcp Servers Request Bad Request Error

401
Post Mcp Servers Request Unauthorized Error

403
Post Mcp Servers Request Forbidden Error

404
Post Mcp Servers Request Not Found Error

500
Post Mcp Servers Request Internal Server Error
---
Create a new custom MCP server with multiple apps
POST
https://backend.composio.dev/api/v3/mcp/servers/custom
POST
/api/v3/mcp/servers/custom

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
custom = client.mcp.custom.create(
    name="Development Integration Server",
    toolkits=["github", "jira"],
)
print(custom.id)
Try it

201
Basic Multi-App Server

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Multi-App Integration Server",
  "auth_config_ids": [
    "auth_cfg_abc123def456",
    "auth_cfg_xyz789"
  ],
  "allowed_tools": [
    "github-issues",
    "jira-tickets",
    "slack-messages",
    "custom-api-tool"
  ],
  "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
  "commands": {
    "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
    "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
    "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
  }
}
Creates a new Model Control Protocol (MCP) server instance that can integrate with multiple applications or toolkits simultaneously. This endpoint allows you to create a server that can access tools from different applications, making it suitable for complex workflows that span multiple services.

Headers
x-api-key
string
Required
Request
This endpoint expects an object.
name
string
Required
format: "^[a-zA-Z0-9- ]+$"
>=4 characters
<=30 characters
Human-readable name to identify this custom MCP server (4-30 characters, alphanumeric, spaces, and hyphens only)

toolkits
list of strings
Required
List of application/toolkit identifiers to enable for this server

auth_config_ids
list of strings
Optional
ID references to existing authentication configurations
custom_tools
list of strings
Optional
Additional custom tool identifiers to enable that aren't part of standard toolkits
managed_auth_via_composio
boolean
Optional
Whether to manage authentication via Composio
Response
Custom MCP server created successfully. Returns the complete server configuration including connection details and command instructions for all specified applications.
id
string
Unique identifier for the newly created custom MCP server
name
string
Human-readable name of the custom MCP server

auth_config_ids
list of strings
ID references to the auth configurations used by this server
allowed_tools
list of strings
List of tool identifiers that are enabled for this server
mcp_url
string
URL endpoint for establishing Server-Sent Events (SSE) connection to this MCP server

commands
object
Set of command line instructions for connecting various clients to this MCP server

Show 3 properties
Errors

400
Post Mcp Servers Custom Request Bad Request Error

401
Post Mcp Servers Custom Request Unauthorized Error

403
Post Mcp Servers Custom Request Forbidden Error

500
Post Mcp Servers Custom Request Internal Server Error
---
API Reference
MCP
Generate MCP URL with custom parameters
POST
https://backend.composio.dev/api/v3/mcp/servers/generate
POST
/api/v3/mcp/servers/generate

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
response = client.mcp.generate.url(
    mcp_server_id="550e8400-e29b-41d4-a716-446655440000",
    connected_account_ids=["account_1", "account_2"],
    user_ids=["user_123456"],
)
print(response.user_ids_url)
Try it

200
Basic URL Generation

{
  "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000",
  "connected_account_urls": [
    "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?include_composio_helper_actions=true&connected_account_ids=account_1&user_id=user_123456,user_789012",
    "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?include_composio_helper_actions=true&connected_account_ids=account_2&user_id=user_123456,user_789012"
  ],
  "user_ids_url": [
    "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?include_composio_helper_actions=true&connected_account_ids=account_1,account_2&user_id=user_123456",
    "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?include_composio_helper_actions=true&connected_account_ids=account_1,account_2&user_id=user_789012"
  ]
}
Generates a Model Control Protocol (MCP) URL for an existing server with custom query parameters. The URL includes user-specific parameters and configuration flags that control the behavior of the MCP connection.

Headers
x-api-key
string
Required
Request
This endpoint expects an object.
mcp_server_id
string
Required
Unique identifier of the MCP server to generate URL for
managed_auth_by_composio
boolean
Optional
Defaults to false
Flag indicating if Composio manages authentication
user_ids
list of strings
Optional
List of user identifiers for whom the URL is generated
connected_account_ids
list of strings
Optional
List of connected account identifiers
Response
Successfully generated MCP URL. Returns the complete URL with all specified query parameters.
mcp_url
string
Base MCP URL without any query parameters
connected_account_urls
list of strings
List of URLs generated for each connected account ID
user_ids_url
list of strings
List of URLs generated for each user ID
Errors

400
Post Mcp Servers Generate Request Bad Request Error

401
Post Mcp Servers Generate Request Unauthorized Error

403
Post Mcp Servers Generate Request Forbidden Error

404
Post Mcp Servers Generate Request Not Found Error

500
Post Mcp Servers Generate Request Internal Server Error
Was this page helpful?
Yes
No
Previous
Get MCP server details by ID
Next
---
Get MCP server details by ID
GET
https://backend.composio.dev/api/v3/mcp/:id
GET
/api/v3/mcp/:id

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
mcp = client.mcp.retrieve(
    "550e8400-e29b-41d4-a716-446655440000",
)
print(mcp.id)
Try it

200
Retrieved

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "GitHub Integration Server",
  "auth_config_ids": [
    "auth_cfg_abc123def456",
    "auth_cfg_xyz789"
  ],
  "allowed_tools": [
    "github-issues",
    "github-repos",
    "github-pull-requests"
  ],
  "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
  "toolkits": [
    "github",
    "jira",
    "slack"
  ],
  "toolkit_icons": {
    "github": "https://assets.composio.dev/logos/github.png",
    "jira": "https://assets.composio.dev/logos/jira.png",
    "slack": "https://assets.composio.dev/logos/slack.png"
  },
  "commands": {
    "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
    "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
    "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
  },
  "updated_at": "2023-06-15T14:30:00.000Z",
  "created_at": "2023-06-10T09:15:00.000Z",
  "server_instance_count": 5,
  "managed_auth_via_composio": true,
  "deleted": true
}
Retrieves detailed configuration information for a specific Model Control Protocol (MCP) server. The returned data includes connection details, associated applications, enabled tools, and authentication configuration.

Path parameters
id
string
Required
The ID of the MCP server
Headers
x-api-key
string
Required
Response
Successfully retrieved MCP server. Returns the complete server configuration including connection details, authentication settings, and available tools.
id
string
UUID of the MCP server instance
name
string
User-defined descriptive name for this MCP server

auth_config_ids
list of strings
ID references to the auth configurations used by this server
allowed_tools
list of strings
Array of tool slugs that this MCP server is allowed to use
mcp_url
string
URL endpoint for establishing SSE connection to this MCP server
toolkits
list of strings
Array of toolkit slugs that this MCP server is allowed to use
toolkit_icons
map from strings to strings
Object mapping each toolkit slug to its icon/logo URL for display purposes

commands
object
Set of command line instructions for connecting various clients to this MCP server

Show 3 properties
updated_at
string
Date and time when this server configuration was last modified
created_at
string
Date and time when this server was initially created
server_instance_count
double
Total count of active user instances connected to this server
managed_auth_via_composio
boolean
Whether the MCP server is managed by Composio
deleted
boolean
Whether the MCP server is deleted
Errors

400
Get Mcp by ID Request Bad Request Error

401
Get Mcp by ID Request Unauthorized Error

403
Get Mcp by ID Request Forbidden Error

404
Get Mcp by ID Request Not Found Error

500
Get Mcp by ID Request Internal Server Error
---
API Reference
MCP
Delete an MCP server
DELETE
https://backend.composio.dev/api/v3/mcp/:id
DELETE
/api/v3/mcp/:id

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
mcp = client.mcp.delete(
    "550e8400-e29b-41d4-a716-446655440000",
)
print(mcp.id)
Try it

200
Deleted

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "deleted": true
}
Performs a soft delete on a Model Control Protocol (MCP) server, making it unavailable for future use. This operation is reversible in the database but cannot be undone through the API. Any applications or services connected to this server will lose access after deletion.

Path parameters
id
string
Required
The ID of the MCP server
Headers
x-api-key
string
Required
Response
Successfully deleted MCP server. The server has been soft-deleted and is no longer available for use.

id
string
Unique identifier of the MCP server to retrieve, update, or delete
deleted
boolean
Indicates whether the MCP server was successfully deleted
Errors

400
Delete Mcp by ID Request Bad Request Error

401
Delete Mcp by ID Request Unauthorized Error

403
Delete Mcp by ID Request Forbidden Error

404
Delete Mcp by ID Request Not Found Error

500
Delete Mcp by ID Request Internal Server Error
---
Update MCP server configuration
PATCH
https://backend.composio.dev/api/v3/mcp/:id
PATCH
/api/v3/mcp/:id

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
mcp = client.mcp.update(
    id="550e8400-e29b-41d4-a716-446655440000",
    name="Updated GitHub Integration Server",
)
print(mcp.id)
Try it

200
Update Server Name

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "GitHub Integration Server",
  "auth_config_ids": [
    "auth_cfg_abc123def456",
    "auth_cfg_xyz789"
  ],
  "allowed_tools": [
    "github-issues",
    "github-repos",
    "github-pull-requests"
  ],
  "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
  "toolkits": [
    "github",
    "jira",
    "slack"
  ],
  "toolkit_icons": {
    "github": "https://assets.composio.dev/logos/github.png",
    "jira": "https://assets.composio.dev/logos/jira.png",
    "slack": "https://assets.composio.dev/logos/slack.png"
  },
  "commands": {
    "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
    "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
    "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
  },
  "updated_at": "2023-06-15T14:30:00.000Z",
  "created_at": "2023-06-10T09:15:00.000Z",
  "server_instance_count": 5,
  "managed_auth_via_composio": true,
  "deleted": true
}
Updates the configuration of an existing Model Control Protocol (MCP) server. You can modify the server name, associated applications, and enabled tools. Only the fields included in the request will be updated.

Path parameters
id
string
Required
The ID of the MCP server
Headers
x-api-key
string
Required
Request
This endpoint expects an object.
name
string
Optional
Human-readable name to identify this MCP server instance (4-30 characters, alphanumeric, spaces, and hyphens only)

toolkits
list of strings
Optional
List of toolkit slugs this server should be configured to work with. Must have the same count and order as auth_config_ids.

allowed_tools
list of strings
Optional
List of action identifiers that should be enabled for this server
managed_auth_via_composio
boolean
Optional
Whether the MCP server is managed by Composio
auth_config_ids
list of strings
Optional
List of auth config IDs to use for this MCP server. Can include multiple different toolkits.
Response
Successfully updated MCP server. Returns the complete updated server configuration including connection details, authentication settings, and available tools.
id
string
UUID of the MCP server instance
name
string
User-defined descriptive name for this MCP server

auth_config_ids
list of strings
ID references to the auth configurations used by this server
allowed_tools
list of strings
Array of tool slugs that this MCP server is allowed to use
mcp_url
string
URL endpoint for establishing SSE connection to this MCP server
toolkits
list of strings
Array of toolkit slugs that this MCP server is allowed to use
toolkit_icons
map from strings to strings
Object mapping each toolkit slug to its icon/logo URL for display purposes

commands
object
Set of command line instructions for connecting various clients to this MCP server

Show 3 properties
updated_at
string
Date and time when this server configuration was last modified
created_at
string
Date and time when this server was initially created
server_instance_count
double
Total count of active user instances connected to this server
managed_auth_via_composio
boolean
Whether the MCP server is managed by Composio
deleted
boolean
Whether the MCP server is deleted
Errors

400
Patch Mcp by ID Request Bad Request Error

401
Patch Mcp by ID Request Unauthorized Error

403
Patch Mcp by ID Request Forbidden Error

404
Patch Mcp by ID Request Not Found Error

500
Patch Mcp by ID Request Internal Server Error
---
List MCP servers for a specific app
GET
https://backend.composio.dev/api/v3/mcp/app/:appKey
GET
/api/v3/mcp/app/:appKey

Python

from composio_client import Composio
client = Composio(
    api_key="My API Key",
)
response = client.mcp.retrieve_app(
    app_key="github",
)
print(response.current_page)
Try it

200
Retrieved

{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "GitHub Integration Server",
      "auth_config_ids": [
        "auth_cfg_abc123def456",
        "auth_cfg_xyz789"
      ],
      "allowed_tools": [
        "github-issues",
        "github-repos"
      ],
      "mcp_url": "https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000?transport=sse",
      "toolkits": [
        "github",
        "jira",
        "slack"
      ],
      "toolkit_icons": {
        "github": "https://assets.composio.dev/logos/github.png",
        "jira": "https://assets.composio.dev/logos/jira.png",
        "slack": "https://assets.composio.dev/logos/slack.png"
      },
      "commands": {
        "cursor": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client cursor",
        "claude": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client claude",
        "windsurf": "npx @composio/mcp@latest setup \"https://mcp.composio.dev/composio/server/550e8400-e29b-41d4-a716-446655440000\" --client windsurf"
      },
      "updated_at": "2023-06-15T14:30:00.000Z",
      "created_at": "2023-06-10T09:15:00.000Z",
      "server_instance_count": 5,
      "managed_auth_via_composio": true
    }
  ],
  "total_pages": 5,
  "current_page": 1
}
Retrieves a paginated list of Model Control Protocol (MCP) servers that are configured for a specific application or toolkit. This endpoint allows you to find all MCP server instances that have access to a particular application, such as GitHub, Slack, or Jira.

Path parameters
appKey
string
Required
The key of the app to find MCP servers for
Headers
x-api-key
string
Required
Query parameters
name
string
Optional
Filter MCP servers by name (case-insensitive partial match)

toolkits
string
Optional
Comma-separated list of toolkit slugs to filter servers by

auth_config_ids
string
Optional
Comma-separated list of auth config IDs to filter servers by

order_by
enum
Optional
Defaults to updated_at
Field to order results by
Allowed values:
created_at
updated_at
order_direction
enum
Optional
Defaults to desc
Direction of ordering
Allowed values:
asc
desc
page_no
double
Optional
Defaults to 1
Page number for pagination (1-based)

limit
double
Optional
Defaults to 10
Number of items per page (default: 10)

Response
Successfully retrieved MCP servers for the specified application. Returns a paginated list of server configurations including connection details and command instructions.
items
list of objects
Array of MCP server configurations

Show 12 properties
total_pages
double
Total number of pages in the paginated response
current_page
double
Current page number being returned
Errors

400
Get Mcp App by App Key Request Bad Request Error

401
Get Mcp App by App Key Request Unauthorized Error

403
Get Mcp App by App Key Request Forbidden Error

404
Get Mcp App by App Key Request Not Found Error

500
Get Mcp App by App Key Request Internal Server Error
---
List all instances for an MCP server
GET
https://backend.composio.dev/api/v3/mcp/servers/:serverId/instances
GET
/api/v3/mcp/servers/:serverId/instances

Python

import requests
url = "https://backend.composio.dev/api/v3/mcp/servers/550e8400-e29b-41d4-a716-446655440000/instances"
querystring = {"page_no":"1","limit":"20","search":"user_123"}
headers = {"x-api-key": "<apiKey>"}
response = requests.get(url, headers=headers, params=querystring)
print(response.json())
Try it

200
Retrieved

{
  "instances": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "instance_id": "user_123456",
      "mcp_server_id": "660e8400-e29b-41d4-a716-446655440001",
      "created_at": "2023-06-10T09:15:00.000Z",
      "updated_at": "2023-06-15T14:30:00.000Z"
    }
  ],
  "server_id": "550e8400-e29b-41d4-a716-446655440000",
  "server_name": "Production GitHub Integration",
  "total_pages": 3,
  "current_page": 1
}
Retrieves a paginated list of user instances (user IDs) associated with a specific Model Control Protocol (MCP) server. This endpoint supports pagination to handle servers with many instances.

Path parameters
serverId
string
Required
The ID of the MCP server
Headers
x-api-key
string
Required
Query parameters
page_no
double
Optional
Defaults to 1
Page number for pagination (1-based)

limit
double
Optional
Defaults to 20
Number of items per page (default: 20)

search
string
Optional
Search instances by user ID/instance ID

order_by
enum
Optional
Defaults to updated_at
Field to order results by
Allowed values:
created_at
updated_at
order_direction
enum
Optional
Defaults to desc
Direction of ordering
Allowed values:
asc
desc
Response
Successfully retrieved MCP server instances. Returns the list of user IDs associated with this server.
instances
list of objects
List of instance objects associated with this MCP server for the current page

Show 5 properties
server_id
string
UUID of the MCP server
server_name
string
Name of the MCP server
total_pages
double
Total number of pages in the paginated response
current_page
double
Current page number being returned
Errors

400
Get Mcp Servers by Server ID Instances Request Bad Request Error

401
Get Mcp Servers by Server ID Instances Request Unauthorized Error

404
Get Mcp Servers by Server ID Instances Request Not Found Error

500
Get Mcp Servers by Server ID Instances Request Internal Server Error
---
Create a new MCP server instance
POST
https://backend.composio.dev/api/v3/mcp/servers/:serverId/instances
POST
/api/v3/mcp/servers/:serverId/instances

Python

import requests
url = "https://backend.composio.dev/api/v3/mcp/servers/550e8400-e29b-41d4-a716-446655440000/instances"
payload = { "user_id": "user_123456" }
headers = {
    "x-api-key": "<apiKey>",
    "Content-Type": "application/json"
}
response = requests.post(url, json=payload, headers=headers)
print(response.json())
Try it

201
Create Instance

{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "instance_id": "user_123456",
  "mcp_server_id": "660e8400-e29b-41d4-a716-446655440001",
  "created_at": "2023-06-10T09:15:00.000Z",
  "updated_at": "2023-06-15T14:30:00.000Z"
}
Creates a new instance for a Model Control Protocol (MCP) server. This endpoint validates that the user has connected accounts for all auth configurations associated with the MCP server before creating the instance.

Path parameters
serverId
string
Required
The ID of the MCP server
Headers
x-api-key
string
Required
Request
This endpoint expects an object.
user_id
string
Required
>=1 character
The user ID (entity ID) that will be used as both the user identifier and instance ID

Response
Successfully created MCP server instance. Returns the created instance details.
id
string
UUID of the instance record
instance_id
string
The instance identifier (same as the user_id)

mcp_server_id
string
UUID of the parent MCP server
created_at
string
Date and time when this instance was created
updated_at
string
Date and time when this instance was last modified
Errors

400
Post Mcp Servers by Server ID Instances Request Bad Request Error

401
Post Mcp Servers by Server ID Instances Request Unauthorized Error

403
Post Mcp Servers by Server ID Instances Request Forbidden Error

404
Post Mcp Servers by Server ID Instances Request Not Found Error

409
Post Mcp Servers by Server ID Instances Request Conflict Error

500
Post Mcp Servers by Server ID Instances Request Internal Server Error
---
elete an MCP server instance and associated connected accounts
DELETE
https://backend.composio.dev/api/v3/mcp/servers/:serverId/instances/:instanceId
DELETE
/api/v3/mcp/servers/:serverId/instances/:instanceId

Python

import requests
url = "https://backend.composio.dev/api/v3/mcp/servers/550e8400-e29b-41d4-a716-446655440000/instances/user_123456"
headers = {"x-api-key": "<apiKey>"}
response = requests.delete(url, headers=headers)
print(response.json())
Try it

200
Deleted

{
  "message": "message",
  "deleted_connected_accounts": 1.1
}
Removes a user instance from the MCP server and deletes all connected accounts for that user that are associated with the auth configurations of this specific MCP server. Connected accounts for other auth configurations are not affected.
Path parameters
serverId
string
Required
The ID of the MCP server
instanceId
string
Required
The instance ID (user ID) to delete

Headers
x-api-key
string
Required
Response
Successfully deleted MCP server instance and associated connected accounts.
message
string
deleted_connected_accounts
double
Errors

400
Delete Mcp Servers by Server ID Instances by Instance ID Request Bad Request Error

401
Delete Mcp Servers by Server ID Instances by Instance ID Request Unauthorized Error

404
Delete Mcp Servers by Server ID Instances by Instance ID Request Not Found Error

500
Delete Mcp Servers by Server ID Instances by Instance ID Request Internal Server Error
Was this page helpful?
Yes
No
