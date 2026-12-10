#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🚀 Kooper AI - Project Setup\n');

// Check if .env exists
const envPath = path.join(__dirname, '..', '.env');
if (!fs.existsSync(envPath)) {
  console.log('📝 Generating environment variables...');
  try {
    execSync('node scripts/generate-env.js', { stdio: 'inherit' });
  } catch (error) {
    console.error('❌ Failed to generate environment variables');
    process.exit(1);
  }
} else {
  console.log('✅ Environment variables already exist');
}

console.log('\n📋 Setup Checklist:');
console.log('   ✅ Environment variables generated');
console.log('   ⚠️  Update GROQ_API_KEY in .env with your actual API key');
console.log('   ⚠️  Ensure PostgreSQL is running (for local development)');
console.log('   ⚠️  Install dependencies if not already done');

console.log('\n🔧 Available Commands:');
console.log('   npm run start:dev          - Start all services in development');
console.log('   npm run build:all          - Build all applications');
console.log('   npm run docker:build       - Build Docker containers');
console.log('   npm run docker:up          - Start Docker containers');
console.log('   npm run docker:down        - Stop Docker containers');
console.log('   npm run docker:logs        - View Docker logs');

const serverIp = process.env.SERVER_IP || 'localhost';
console.log('\n🌐 Service URLs (after starting):');
console.log(`   Client:        http://${serverIp}:4200`);
console.log(`   API Gateway:   http://${serverIp}:3000/api`);
console.log(`   Auth Service:  http://${serverIp}:3003/api`);
console.log(`   Agent Service: http://${serverIp}:3001/api`);
console.log(`   Generation:    http://${serverIp}:3002/api`);
console.log(`   Content:        http://${serverIp}:3004/api`);

console.log('\n📚 Documentation:');
console.log('   - ENVIRONMENT.md - Environment configuration guide');
console.log('   - README.md      - Project overview and usage');

console.log('\n🎉 Setup complete! Ready to develop with Kooper AI.'); 