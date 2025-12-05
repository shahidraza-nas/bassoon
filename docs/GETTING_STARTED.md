# Microservices System - Getting Started Guide

## Prerequisites

Before you begin, ensure you have installed:

- **Node.js 20+** (Download from <https://nodejs.org/>)
- **Docker Desktop** (Download from <https://www.docker.com/products/docker-desktop/>)
- **pnpm** (Install via: `npm install -g pnpm`)
- **Git** (for cloning the repository)

## Step-by-Step Setup

### 1. Install Dependencies

```bash
# Install all dependencies for all services
pnpm install
```

This will install dependencies for all microservices in the monorepo.

### 2. Start Infrastructure Services

Start Redis and PostgreSQL using Docker Compose:

```bash
# Start Redis and PostgreSQL
docker-compose up -d

# Verify containers are running
docker-compose ps
```

You should see:

- `ms-redis` (Redis server)
- `ms-postgres` (PostgreSQL database)
- `ms-redis-commander` (Redis GUI)
- `ms-pgadmin` (PostgreSQL GUI)

### 3. Access Admin Tools

**Redis Commander** (View Redis data):

- URL: <http://localhost:8081>
- No login required

**pgAdmin** (Manage PostgreSQL):

- URL: <http://localhost:5050>
- Email: `admin@example.com`
- Password: `admin123`

### 4. Configure Environment Variables

Copy the example environment files:

```bash
# For each service, copy .env.example to .env
cp services/orders-service/.env.example services/orders-service/.env
cp services/auth-service/.env.example services/auth-service/.env
cp services/payments-service/.env.example services/payments-service/.env
cp services/inventory-service/.env.example services/inventory-service/.env
cp services/notifications-service/.env.example services/notifications-service/.env
```

**Important:** Update these files with your actual configuration (API keys, secrets, etc.)

### 5. Build Shared Libraries

```bash
# Build shared libraries that services depend on
pnpm --filter @shared/redis-client build
pnpm --filter @shared/types build
```

### 6. Setup Databases (When Ready)

Once you create Prisma schemas for each service:

```bash
# Generate Prisma clients
pnpm --filter orders-service prisma:generate

# Run database migrations
pnpm --filter orders-service prisma:migrate
```

### 7. Start Development Servers

#### Option A: Start All Services

```bash
# Start all microservices simultaneously
pnpm dev
```

#### Option B: Start Individual Services

```bash
# In separate terminal windows:
pnpm dev:orders       # Orders Service (port 3002)
pnpm dev:auth         # Auth Service (port 3001)
pnpm dev:payments     # Payments Service (port 3003)
pnpm dev:inventory    # Inventory Service (port 3004)
pnpm dev:notifications # Notifications Service (port 3005)
```

### 8. Test the System

#### Check Service Health

```bash
# Orders service
curl http://localhost:3002/health

# Expected response:
# {"status":"healthy","service":"orders-service"}
```

#### Monitor Redis Streams

```bash
# Connect to Redis CLI
docker exec -it ms-redis redis-cli

# Authenticate
AUTH redis123

# View stream info
XINFO STREAM orders:events

# Read messages from stream
XREAD COUNT 10 STREAMS orders:events 0
```

#### Monitor Redis Queues (BullMQ)

```bash
# Inside Redis CLI:
# Check queue length
LLEN bull:email-queue:wait

# Check completed jobs
LLEN bull:email-queue:completed
```

### 9. View Logs

```bash
# View logs from all services
docker-compose logs -f

# View logs from specific service
docker-compose logs -f orders-service

# View Node.js service logs (when running with pnpm dev)
# Logs will appear in the terminal where you started the service
```

## Development Workflow

### Making Changes

1. Edit code in any service
2. Changes will auto-reload (thanks to `tsx watch`)
3. Check logs for errors
4. Test the changes

### Adding a New Service

1. Create service directory: `services/new-service/`
2. Copy structure from existing service (e.g., orders-service)
3. Update `package.json` with service name
4. Add to `docker-compose.yml` (optional)
5. Install dependencies: `pnpm install`
6. Start service: `pnpm --filter new-service dev`

### Running Tests

```bash
# Run tests for all services
pnpm test

# Run tests for specific service
pnpm --filter orders-service test
```

## Common Commands

```bash
# Install new dependency for a service
pnpm --filter orders-service add express

# Install dev dependency
pnpm --filter orders-service add -D @types/express

# Build all services
pnpm build

# Clean all build artifacts
pnpm clean

# Rebuild everything from scratch
pnpm clean && pnpm install && pnpm build
```

## Troubleshooting

### Redis Connection Issues

```bash
# Check Redis is running
docker ps | grep redis

# Restart Redis
docker-compose restart redis

# View Redis logs
docker-compose logs redis
```

### PostgreSQL Connection Issues

```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Restart PostgreSQL
docker-compose restart postgres

# Connect to PostgreSQL
docker exec -it ms-postgres psql -U admin -d orders_db
```

### Port Already in Use

```bash
# Windows: Find process using port 3002
netstat -ano | findstr :3002

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F

# Linux/Mac: Find and kill process
lsof -ti:3002 | xargs kill -9
```

### Module Not Found Errors

```bash
# Reinstall dependencies
pnpm install

# Rebuild shared libraries
pnpm --filter @shared/redis-client build
pnpm --filter @shared/types build
```

## Next Steps

1. ✅ Complete the setup above
2. 📖 Read `ARCHITECTURE.md` for detailed architecture
3. 🔧 Implement database models with Prisma
4. 🧪 Write tests for your services
5. 🚀 Deploy to production (see deployment guide)

## Getting Help

- Check `ARCHITECTURE.md` for detailed documentation
- Review code examples in each service
- Check logs for detailed error messages
- Open an issue on GitHub (if applicable)

## Quick Reference

| Service | Port | Purpose |
|---------|------|---------|
| API Gateway | 3000 | Main entry point |
| Auth Service | 3001 | Authentication |
| Orders Service | 3002 | Order management |
| Payments Service | 3003 | Payment processing |
| Inventory Service | 3004 | Stock management |
| Notifications Service | 3005 | Email/SMS |
| Redis | 6379 | Message broker |
| PostgreSQL | 5432 | Database |
| Redis Commander | 8081 | Redis GUI |
| pgAdmin | 5050 | PostgreSQL GUI |

---

**Ready to code!** Start with the orders service and work through the examples in `ARCHITECTURE.md`.
