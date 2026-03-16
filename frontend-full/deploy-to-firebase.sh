#!/bin/bash

# Firebase Hosting Deployment Script for ADK.Build Frontend
# This script will deploy the frontend to Firebase Hosting

echo "========================================"
echo "ADK.Build Frontend - Firebase Deployment"
echo "========================================"
echo ""

# Check if Firebase CLI is installed
if ! command -v firebase &> /dev/null; then
    echo "Firebase CLI is not installed globally."
    echo "Using local Firebase CLI from node_modules..."
    FIREBASE_CMD="npx firebase"
else
    FIREBASE_CMD="firebase"
fi

echo "Step 1: Authenticating with Firebase"
echo "-------------------------------------"
echo "If not already logged in, run: $FIREBASE_CMD login"
echo ""

echo "Step 2: Checking project configuration"
echo "--------------------------------------"
$FIREBASE_CMD use
echo ""

echo "Step 3: Deploying to Firebase Hosting"
echo "-------------------------------------"
echo "Deploying the following files:"
echo "  - index.html (Home page)"
echo "  - generator.html (Generator interface)"
echo "  - agents.html (Agents management)"
echo "  - chat.html (Chat interface)"
echo "  - logs.html (Logs viewer)"
echo ""

# Deploy to Firebase Hosting
$FIREBASE_CMD deploy --only hosting

echo ""
echo "========================================"
echo "Deployment Complete!"
echo "========================================"
echo ""
echo "Your frontend should now be available at:"
echo "  https://adk-build-prod.web.app"
echo "  OR"
echo "  https://adk-build-prod.firebaseapp.com"
echo ""
echo "To view deployment details, visit:"
echo "  https://console.firebase.google.com/project/adk-build-prod/hosting"