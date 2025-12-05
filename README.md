# Microservices System with Redis & TypeScript

A production-ready, event-driven microservices architecture built with Node.js, TypeScript, and Redis.

## 🏗️ Architecture

This system implements a scalable microservices architecture with:

- **Event-Driven Communication** using Redis Streams
- **Background Job Processing** with BullMQ
- **Real-time Updates** via Redis Pub/Sub
- **Independent Services** with their own databases
- **API Gateway** for unified client interface

## 📚 Documentation

See [ARCHITECTURE.md](./ARCHITECTURE.md) for comprehensive documentation including:

- Detailed architecture diagrams
- Communication patterns (Streams, Pub/Sub, Queues)
- Complete code examples
- Scaling strategies
- Implementation roadmap

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- pnpm (recommended) or npm

### 1. Clone & Install

```bash
# Install dependencies
pnpm install

# Or with npm
npm install
```

### 2. Start Infrastructure

```bash
# Start Redis, PostgreSQL, and admin tools
docker-compose up -d

# Check services
docker-compose ps
```

**Access Admin Tools:**

- Redis Commander: <http://localhost:8081>
- pgAdmin: <http://localhost:5050>

### 3. Setup Environment

```bash
# Copy example env files for each service
cp services/orders-service/.env.example services/orders-service/.env
cp services/auth-service/.env.example services/auth-service/.env
# ... repeat for other services

# Update with your configuration
```

### 4. Run Migrations

```bash
# Generate Prisma clients
pnpm --filter orders-service prisma:generate
pnpm --filter auth-service prisma:generate
pnpm --filter payments-service prisma:generate
pnpm --filter inventory-service prisma:generate

# Run migrations
pnpm --filter orders-service prisma:migrate
```

### 5. Start Services

```bash
# Start all services in development mode
pnpm dev

# Or start individual services
pnpm dev:orders
pnpm dev:auth
pnpm dev:payments
```

## 📦 Services

| Service | Port | Description |
|---------|------|-------------|
| API Gateway | 3000 | Single entry point, routing |
| Auth Service | 3001 | Authentication & authorization |
| Orders Service | 3002 | Order management |
| Payments Service | 3003 | Payment processing |
| Inventory Service | 3004 | Stock management |
| Notifications Service | 3005 | Email/SMS notifications |

## 🧪 Testing

```bash
# Test order creation flow
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "items": [
      {"productId": "prod_123", "quantity": 2, "price": 29.99}
    ],
    "shippingAddress": {
      "street": "123 Main St",
      "city": "New York",
      "zipCode": "10001",
      "country": "USA"
    }
  }'
```

## 📊 Monitoring

```bash
# Check Redis Streams
docker exec -it ms-redis redis-cli
> AUTH redis123
> XINFO STREAM orders:events

# Check Queue Status
> LLEN bull:email-queue:wait

# Monitor Service Logs
docker-compose logs -f orders-service
```

## 🏗️ Project Structure

txt```
ms/
├── services/              # Microservices
│   ├── api-gateway/
│   ├── auth-service/
│   ├── orders-service/
│   ├── payments-service/
│   ├── inventory-service/
│   └── notifications-service/
├── shared/                # Shared libraries
│   ├── types/            # TypeScript types
│   ├── redis-client/     # Redis connection
│   └── utils/            # Common utilities
├── docker-compose.yml    # Infrastructure
├── ARCHITECTURE.md       # Full documentation
└── README.md            # This file
txt```

## 🔧 Development

```bash
# Build all services
pnpm build

# Run tests
pnpm test

# Lint code
pnpm lint

# Clean build artifacts
pnpm clean
```

## 📈 Scaling

### Horizontal Scaling

```bash
# Scale individual services
docker-compose up -d --scale orders-service=3
docker-compose up -d --scale payments-service=2
```

### Redis Cluster

For production with high traffic, migrate to Redis Cluster:

```bash
# See docker-compose.cluster.yml
docker-compose -f docker-compose.cluster.yml up -d
```

## 🔐 Security

- Use environment variables for secrets
- Enable Redis AUTH in production
- Use TLS for Redis connections
- Implement rate limiting at API Gateway
- Validate all inputs with Zod schemas
- Use JWT with short expiration times

## 🛠️ Tech Stack

- **Runtime:** Node.js 20 LTS
- **Language:** TypeScript 5
- **Framework:** Express.js
- **Message Broker:** Redis 7
- **Queue System:** BullMQ
- **Database:** PostgreSQL 16
- **ORM:** Prisma
- **Validation:** Zod
- **Auth:** JWT
- **Logging:** Winston

## 📖 Additional Resources

- [Redis Streams Documentation](https://redis.io/docs/data-types/streams/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Microservices Patterns](https://microservices.io/patterns/)

## 🗺️ Roadmap

- [ ] Phase 1: MVP (Basic services + Redis integration)
- [ ] Phase 2: Production ready (Monitoring, error handling)
- [ ] Phase 3: Scaling (Kubernetes, load balancing)
- [ ] Phase 4: Advanced features (Kafka, GraphQL, ML)

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed roadmap.

## 📝 License

MIT

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines first.

---

**Need Help?** Check the [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed documentation and examples.
