#!/bin/bash

# Kooper AI Master Service Launcher
# Launching all 5 microservices sequentially with port verification

IP="localhost"
echo "🚀 Starting Kooper AI Microservices on $IP..."

# 1. Start Auth Service (3003)
echo "🔑 Starting Auth Service..."
npx nx build auth-service
node dist/auth-service/main.js > auth.log 2>&1 &
echo "Wait 5s..."
sleep 5

# 2. Start Agent Service (3001)
echo "🤖 Starting Agent Service..."
npx nx build agent-service
node dist/agent-service/main.js > agent.log 2>&1 &
echo "Wait 5s..."
sleep 5

# 3. Start Generation Service (3002)
echo "🧠 Starting Generation Service..."
npx nx build generation-service
node dist/generation-service/main.js > generation.log 2>&1 &
echo "Wait 5s..."
sleep 5

# 4. Start Content Service (3004)
echo "📦 Starting Content Service..."
npx nx build content-service
node dist/content-service/main.js > content.log 2>&1 &
echo "Wait 5s..."
sleep 5

# 5. Start API Gateway (3000)
echo "🌉 Starting API Gateway..."
npx nx build api-gateway
node dist/api-gateway/main.js > gateway.log 2>&1 &
echo "Wait 5s..."
sleep 5

echo "✅ All backend services launched. Checking ports..."
lsof -i :3000,3001,3002,3003,3004

echo "🌐 Starting Frontends..."
npx kill-port 4200 4201
npx serve -s dist/client/browser -l 4200 > client.log 2>&1 &
npx serve -s dist/admin-panel/browser -l 4201 > admin.log 2>&1 &

echo "✨ Kooper AI is LIVE at:"
echo "Admin Panel: http://$IP:4201"
echo "Client App: http://$IP:4200"
echo "Gateway: http://$IP:3000/api"
