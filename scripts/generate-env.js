#!/usr/bin/env node

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

console.log('🔐 Generating secure environment variables for Kooper AI...\n');

// Generate secure secrets
const jwtSecret = crypto.randomBytes(64).toString('hex');
const dbPassword = crypto.randomBytes(32).toString('hex');
const groqApiKey = process.env.GROQ_API_KEY || 'your-groq-api-key-here';

// Create environment configuration
const serverIp = process.env.SERVER_IP || 'localhost';
const envContent = `# ===========================================
# Kooper AI - Environment Configuration
# Generated on: ${new Date().toISOString()}
# ===========================================

# API Keys
GROQ_API_KEY='${groqApiKey}'

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=kooper_user
DB_PASSWORD=${dbPassword}
DB_DATABASE=kooper_db

# JWT Configuration
JWT_SECRET=${jwtSecret}
JWT_EXPIRES_IN=24h

# Service Ports
API_GATEWAY_PORT=3000
AGENT_SERVICE_PORT=3001
GENERATION_SERVICE_PORT=3002
AUTH_SERVICE_PORT=3003
CONTENT_SERVICE_PORT=3004

# Environment & Security
NODE_ENV=development
SERVER_IP=${serverIp}
NG_APP_SERVER_IP=${serverIp}
CORS_ORIGINS=http://\${SERVER_IP}:4200,http://\${SERVER_IP}:4201,http://\${SERVER_IP}:3000
BCRYPT_ROUNDS=10

# Optional Configuration
DB_POOL_SIZE=10
DB_POOL_TIMEOUT=30000
LOG_LEVEL=info
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads

# ===========================================
# Security Notes:
# - Keep this file secure and never commit to version control
# - Change these values in production
# - Use strong, unique passwords for production databases
# ===========================================
`;

// Write to .env file
const envPath = path.join(__dirname, '..', '.env');
fs.writeFileSync(envPath, envContent);

console.log('✅ Environment variables generated successfully!');
console.log(`📁 File created: ${envPath}`);
console.log('\n🔑 Generated Secrets:');
console.log(`   JWT Secret: ${jwtSecret.substring(0, 20)}...`);
console.log(`   DB Password: ${dbPassword.substring(0, 20)}...`);
console.log('\n⚠️  Important:');
console.log('   - Keep your .env file secure');
console.log('   - Never commit it to version control');
console.log('   - Update GROQ_API_KEY with your actual API key');
console.log('   - Change these values for production deployment');
console.log('\n🚀 You can now start the application with:');
console.log('   npm run start:dev');
console.log('   or');
console.log('   docker-compose up --build'); 