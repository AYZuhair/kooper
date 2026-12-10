# Environment Configuration Guide

## Required Environment Variables

Create a `.env` file in the root directory with the following variables:

### API Keys
```bash
# Groq API Configuration
GROQ_API_KEY='your-groq-api-key-here'
# Google OAuth Client ID
GOOGLE_CLIENT_ID='your-google-client-id-here'
```

### Database Configuration
```bash
# PostgreSQL Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=kooper_user
DB_PASSWORD=kooper_password
DB_DATABASE=kooper_db
```

### JWT Authentication
```bash
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=24h
```

### Service Ports
```bash
# Service Ports
API_GATEWAY_PORT=3000
AGENT_SERVICE_PORT=3001
GENERATION_SERVICE_PORT=3002
AUTH_SERVICE_PORT=3003
CONTENT_SERVICE_PORT=3004
```

### Environment & Security
```bash
# Node Environment
NODE_ENV=development

# CORS Origins (comma-separated)
CORS_ORIGINS=http://localhost:4200,http://localhost:3000

# Security
BCRYPT_ROUNDS=10
```

### Optional Configuration
```bash
# Database Connection Pool
DB_POOL_SIZE=10
DB_POOL_TIMEOUT=30000

# Logging
LOG_LEVEL=info

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# File Upload (future use)
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
```

## Complete .env File Example

```bash
# ===========================================
# Kooper AI - Environment Configuration
# ===========================================

# API Keys
GROQ_API_KEY='your-groq-api-key-here'
# Google OAuth Client ID
GOOGLE_CLIENT_ID='your-google-client-id-here'

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=kooper_user
DB_PASSWORD=kooper_password
DB_DATABASE=kooper_db

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=24h

# Service Ports
API_GATEWAY_PORT=3000
AGENT_SERVICE_PORT=3001
GENERATION_SERVICE_PORT=3002
AUTH_SERVICE_PORT=3003
CONTENT_SERVICE_PORT=3004

# Environment & Security
NODE_ENV=development
CORS_ORIGINS=http://localhost:4200,http://localhost:3000
BCRYPT_ROUNDS=10

# Optional Configuration
DB_POOL_SIZE=10
DB_POOL_TIMEOUT=30000
LOG_LEVEL=info
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
```

## Production Environment Variables

For production deployment, update these values:

```bash
# Production Database (use your actual database credentials)
DB_HOST=your-production-db-host
DB_USERNAME=your-production-username
DB_PASSWORD=your-production-password
DB_DATABASE=your-production-database

# Production JWT Secret (generate a strong secret)
JWT_SECRET=your-very-long-and-very-random-production-secret-key

# Production CORS Origins
CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Production Environment
NODE_ENV=production
```

## Docker Environment Variables

When using Docker Compose, these variables are automatically loaded from the `.env` file:

```bash
# Docker Compose will use these variables
POSTGRES_DB=${DB_DATABASE}
POSTGRES_USER=${DB_USERNAME}
POSTGRES_PASSWORD=${DB_PASSWORD}
```

## Security Notes

1. **Never commit your `.env` file to version control**
2. **Use strong, unique passwords for production**
3. **Generate a cryptographically secure JWT secret**
4. **Limit CORS origins to your actual domains**
5. **Use environment-specific configurations**

## Generating Secure Secrets

### JWT Secret
```bash
# Generate a secure JWT secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### Database Password
```bash
# Generate a secure database password
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Environment Variable Usage by Service

### API Gateway
- `JWT_SECRET` - For token validation
- `AGENT_SERVICE_PORT` - Proxy to agent service
- `GENERATION_SERVICE_PORT` - Proxy to generation service
- `CONTENT_SERVICE_PORT` - Proxy to content service

### Auth Service
- `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` - Database connection
- `JWT_SECRET`, `JWT_EXPIRES_IN` - JWT configuration
- `BCRYPT_ROUNDS` - Password hashing
- `GOOGLE_CLIENT_ID` - Google OAuth client ID for verifying tokens

### Content Service
- `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` - Database connection
- `JWT_SECRET`, `JWT_EXPIRES_IN` - JWT validation

### Generation Service
- `GROQ_API_KEY` - Groq API access

### Agent Service
- Database connection (if needed for future features)

### Client
- Uses environment variables through the API gateway 
- Uses Google OAuth client ID via `src/app/google.config.ts` (update this file for client ID changes) 