# --- Build Stage ---
FROM node:20-alpine AS builder

WORKDIR /app

# Install build dependencies
RUN apk add --no-cache python3 make g++ 

# Copy workspace configuration
COPY package*.json ./
COPY nx.json ./
COPY tsconfig*.json ./

# Install all dependencies
RUN npm install --legacy-peer-deps

# Copy all source code
COPY . .

# Build all 5 backend microservices
RUN npx nx run-many --target=build --projects=auth-service,agent-service,generation-service,content-service,api-gateway --configuration=production

# --- Production Stage ---
FROM node:20-alpine AS runner

WORKDIR /app

# Create log directory
RUN mkdir -p /var/log

# Copy production bundle and necessary node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/start-production.sh ./start-production.sh

# Ensure start script is executable
RUN chmod +x ./start-production.sh

# The Gateway is our public interface
EXPOSE 3000

# Other internal ports (for documentation/local testing)
EXPOSE 3001 3002 3003 3004

# Start all services
CMD ["/bin/sh", "./start-production.sh"]
