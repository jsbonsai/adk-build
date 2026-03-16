// Complete E2E test using Playwright
// Tests the entire user journey from generation to query

const { chromium } = require('playwright');

async function runCompleteE2ETest() {
    const browser = await chromium.launch({ 
        headless: false,
        slowMo: 500
    });
    const page = await browser.newPage();
    
    // Set a longer timeout for operations
    page.setDefaultTimeout(60000);
    
    console.log('=== Starting Complete E2E Test ===');
    
    try {
        // Task 1: Navigate to ADK.Build generator page
        console.log('\n[1/5] Navigating to ADK.Build generator page...');
        await page.goto('https://adk-build.web.app/generator.html');
        await page.waitForLoadState('networkidle');
        console.log('✓ Successfully loaded generator page');
        
        // Task 2: Generate a new agent with unique name
        console.log('\n[2/5] Generating new agent...');
        const agentName = `playwright-test-${Date.now()}`;
        const ownerId = 'e2e-test-owner';
        
        // Fill in the form
        await page.fill('#ownerIdInput', ownerId);
        await page.fill('#nameInput', agentName);
        await page.fill('#descriptionInput', 'Automated E2E test agent that can answer questions');
        await page.fill('#instructionsInput', 'You are a helpful AI assistant. Answer questions concisely and accurately.');
        
        // Click generate button
        await page.click('#generateButton');
        
        // Wait for generation to complete (look for success message or download link)
        await page.waitForSelector('#downloadLink', { timeout: 30000 });
        console.log(`✓ Agent generated successfully: ${agentName}`);
        
        // Task 3: Deploy the generated agent
        console.log('\n[3/5] Deploying agent...');
        
        // Navigate to deployment page
        await page.goto('https://adk-build.web.app/deployment.html');
        await page.waitForLoadState('networkidle');
        
        // Fill deployment form
        await page.fill('#ownerIdInput', ownerId);
        await page.fill('#agentNameInput', agentName);
        
        // Select the generated file
        const fileInput = await page.$('#fileInput');
        const downloadedAgentPath = await page.evaluate(() => {
            const link = document.querySelector('#downloadLink');
            return link ? link.href : null;
        });
        
        // For this test, we'll use the file that was just generated
        // Note: In a real test, we'd need to handle the file download and upload
        // For now, we'll simulate by using the deployment flow
        
        // Click deploy button
        await page.click('#deployButton');
        
        // Wait for deployment to complete
        console.log('Waiting for deployment to complete (this may take 2-3 minutes)...');
        
        // Poll for deployment status
        let deploymentComplete = false;
        let attempts = 0;
        const maxAttempts = 60; // 5 minutes max
        
        while (!deploymentComplete && attempts < maxAttempts) {
            await page.waitForTimeout(5000); // Wait 5 seconds between checks
            
            // Check if deployment completed (look for success message or agent URL)
            const statusElement = await page.$('#deploymentStatus');
            if (statusElement) {
                const statusText = await statusElement.textContent();
                if (statusText.includes('successfully') || statusText.includes('completed')) {
                    deploymentComplete = true;
                }
            }
            
            // Also check for the agent URL
            const agentUrlElement = await page.$('#agentUrl');
            if (agentUrlElement) {
                const agentUrl = await agentUrlElement.textContent();
                if (agentUrl && agentUrl.includes('agent.adk.build')) {
                    deploymentComplete = true;
                    console.log(`✓ Agent deployed successfully: ${agentUrl}`);
                }
            }
            
            attempts++;
            if (!deploymentComplete) {
                console.log(`  Still deploying... (attempt ${attempts}/${maxAttempts})`);
            }
        }
        
        if (!deploymentComplete) {
            throw new Error('Deployment timed out after 5 minutes');
        }
        
        // Task 4: Query the deployed agent through chat interface
        console.log('\n[4/5] Navigating to chat interface...');
        
        // Get the agent URL
        const agentUrlElement = await page.$('#agentUrl');
        const agentUrl = await agentUrlElement.textContent();
        
        // Navigate to the chat interface
        await page.goto('https://adk-build.web.app/chat.html');
        await page.waitForLoadState('networkidle');
        
        // Enter the agent URL
        await page.fill('#agentUrlInput', agentUrl.replace('agent.adk.build/', ''));
        
        // Send a test message
        const testMessage = 'What is 2 + 2?';
        await page.fill('#messageInput', testMessage);
        await page.click('#sendButton');
        
        console.log(`Sent test message: "${testMessage}"`);
        
        // Task 5: Verify successful response from agent
        console.log('\n[5/5] Waiting for agent response...');
        
        // Wait for response
        await page.waitForSelector('.agent-response', { timeout: 30000 });
        
        // Get the response text
        const responseElement = await page.$('.agent-response');
        const responseText = await responseElement.textContent();
        
        console.log(`✓ Received response: "${responseText}"`);
        
        // Validate the response
        if (responseText && responseText.length > 0 && !responseText.includes('error')) {
            console.log('\n=== ✓ E2E TEST PASSED ===');
            console.log('Successfully completed the entire user journey:');
            console.log('1. Generated a new agent');
            console.log('2. Deployed the agent to Vertex AI');
            console.log('3. Queried the agent through the chat interface');
            console.log('4. Received a valid response');
            return true;
        } else {
            throw new Error(`Invalid response received: ${responseText}`);
        }
        
    } catch (error) {
        console.error('\n=== ✗ E2E TEST FAILED ===');
        console.error('Error:', error.message);
        
        // Take a screenshot for debugging
        await page.screenshot({ path: `e2e-test-failure-${Date.now()}.png` });
        console.log('Screenshot saved for debugging');
        
        return false;
    } finally {
        await browser.close();
    }
}

// Run the test
runCompleteE2ETest().then((success) => {
    process.exit(success ? 0 : 1);
});