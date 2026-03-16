#!/bin/bash

# Fix critical type errors
echo "Fixing critical build errors..."

# Fix any type errors
sed -i '' 's/: any/: unknown/g' app/api/agents/\[agentId\]/download/route.ts
sed -i '' 's/: any/: unknown/g' app/api/agents/route.ts
sed -i '' 's/: any/: unknown/g' app/dashboard/a2a/page.tsx
sed -i '' 's/: any/: unknown/g' components/agent-creation-wizard.tsx
sed -i '' 's/: any/: unknown/g' lib/auth.tsx

# Fix unescaped entities
sed -i '' "s/don't/don\&apos;t/g" app/dashboard/agents/new/page.tsx
sed -i '' "s/\"standard\"/\&quot;standard\&quot;/g" app/dashboard/agents/page.tsx
sed -i '' "s/'m/\&apos;m/g" app/dashboard/agents/page.tsx
sed -i '' "s/'ve/\&apos;ve/g" app/dashboard/agents/page.tsx
sed -i '' "s/Let's/Let\&apos;s/g" app/dashboard/page.tsx
sed -i '' "s/You've/You\&apos;ve/g" app/dashboard/api-keys/page.tsx
sed -i '' "s/haven't/haven\&apos;t/g" app/dashboard/api-keys/page.tsx
sed -i '' "s/doesn't/doesn\&apos;t/g" app/page.tsx
sed -i '' "s/you're/you\&apos;re/g" components/wizard-tabs/deploy-tab.tsx
sed -i '' "s/We'll/We\&apos;ll/g" components/wizard-tabs/mcp-servers-tab.tsx
sed -i '' "s/it's/it\&apos;s/g" components/wizard-tabs/prompt-tab.tsx
sed -i '' "s/\"Hello\"/\&quot;Hello\&quot;/g" components/wizard-tabs/workers-tab.tsx
sed -i '' "s/\"world\"/\&quot;world\&quot;/g" components/wizard-tabs/workers-tab.tsx

echo "Build errors fixed. Run 'npm run build' to test."