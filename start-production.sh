#!/bin/bash

# Kooper AI Master Production Launcher
# This script starts all 5 backend microservices in the background.

echo "🚀 Starting Kooper AI Production Backend Cluster..."

# Ensure we are in the right directory
cd /app

# 1. Start Auth Service (Port 3003)
echo "🔑 Launching Auth Service..."
node dist/auth-service/main.js > /var/log/auth.log 2>&1 &

# 2. Start Agent Service (Port 3001)
echo "🤖 Launching Agent Service..."
node dist/agent-service/main.js > /var/log/agent.log 2>&1 &

# 3. Start Generation Service (Port 3002)
echo "🧠 Launching Generation Service..."
node dist/generation-service/main.js > /var/log/generation.log 2>&1 &

# 4. Start Content Service (Port 3004)
echo "📦 Launching Content Service..."
node dist/content-service/main.js > /var/log/content.log 2>&1 &

# 5. Start API Gateway (Port 3000)
# This is our main public entry point.
echo "🌉 Launching API Gateway (Master Entry)..."
node dist/api-gateway/main.js > /var/log/gateway.log 2>&1 &

# Wait for all background processes
echo "✅ All services initiated. Monitoring logs..."
wait -n
