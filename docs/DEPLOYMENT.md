# Deployment Guide - Microservices System

## Table of Contents

1. [Development Deployment](#development-deployment)
2. [Production Deployment](#production-deployment)
3. [Docker Deployment](#docker-deployment)
4. [Kubernetes Deployment](#kubernetes-deployment)
5. [Monitoring & Logging](#monitoring--logging)

---

## Development Deployment

### Local Development (Already Covered)

See `GETTING_STARTED.md` for local setup.

---

## Production Deployment

### Environment Configuration

**Production Environment Variables:**

Create `.env.production` for each service:

```bash
NODE_ENV=production
PORT=3002

# Redis Configuration
REDIS_HOST=your-redis-cluster.example.com
REDIS_PORT=6379
REDIS_PASSWORD=strong-password-here
REDIS_TLS=true

# Database
DATABASE_URL=postgresql://user:password@db-host:5432/orders_db?ssl=true

# Security
JWT_SECRET=your-very-strong-secret-key-256-bits

# External Services
STRIPE_SECRET_KEY=sk_live_xxx
SENDGRID_API_KEY=SG.xxx

# Monitoring
LOG_LEVEL=warn
SENTRY_DSN=https://xxx@sentry.io/xxx
```

### Build for Production

```bash
# Build all services
pnpm build

# Test production builds locally
NODE_ENV=production node dist/server.js
```

---

## Docker Deployment

### Production Docker Compose

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  # Redis Cluster (3 masters)
  redis-master-1:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis-1-data:/data
    networks:
      - microservices

  redis-master-2:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis-2-data:/data
    networks:
      - microservices

  redis-master-3:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redis-3-data:/data
    networks:
      - microservices

  # API Gateway (load balanced)
  api-gateway:
    build:
      context: ./services/api-gateway
      dockerfile: Dockerfile.prod
    deploy:
      replicas: 3
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
    environment:
      - NODE_ENV=production
      - REDIS_HOST=redis-master-1
    networks:
      - microservices
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  # Orders Service (scaled)
  orders-service:
    build:
      context: ./services/orders-service
      dockerfile: Dockerfile.prod
    deploy:
      replicas: 2
    env_file:
      - ./services/orders-service/.env.production
    depends_on:
      - redis-master-1
      - postgres
    networks:
      - microservices

  # Nginx Load Balancer
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
    depends_on:
      - api-gateway
    networks:
      - microservices

networks:
  microservices:
    driver: bridge

volumes:
  redis-1-data:
  redis-2-data:
  redis-3-data:
```

### Production Dockerfile

Create `Dockerfile.prod`:

```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy dependencies
COPY package.json pnpm-lock.yaml ./
COPY shared/ ./shared/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build shared libraries
WORKDIR /app/shared/redis-client
RUN pnpm build

WORKDIR /app/shared/types
RUN pnpm build

# Copy service code
WORKDIR /app
COPY services/orders-service/ ./services/orders-service/

# Build service
WORKDIR /app/services/orders-service
RUN pnpm build

# Production stage
FROM node:20-alpine

WORKDIR /app

RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./
COPY services/orders-service/package.json ./services/orders-service/

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Copy built files
COPY --from=builder /app/services/orders-service/dist ./dist
COPY --from=builder /app/shared ./shared

# Non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
USER nodejs

EXPOSE 3002

CMD ["node", "dist/server.js"]
```

### Deploy with Docker

```bash
# Build images
docker-compose -f docker-compose.prod.yml build

# Start services
docker-compose -f docker-compose.prod.yml up -d

# Scale services
docker-compose -f docker-compose.prod.yml up -d --scale orders-service=5

# View logs
docker-compose -f docker-compose.prod.yml logs -f
```

---

## Kubernetes Deployment

### Prerequisites

- Kubernetes cluster (EKS, GKE, AKS, or local)
- kubectl configured
- Helm (optional but recommended)

### Kubernetes Manifests

**`k8s/namespace.yaml`:**

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: microservices
```

**`k8s/redis-statefulset.yaml`:**

```yaml
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: redis
  namespace: microservices
spec:
  serviceName: redis
  replicas: 3
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      containers:
      - name: redis
        image: redis:7-alpine
        ports:
        - containerPort: 6379
          name: redis
        command:
        - redis-server
        - --cluster-enabled
        - "yes"
        - --appendonly
        - "yes"
        volumeMounts:
        - name: redis-data
          mountPath: /data
  volumeClaimTemplates:
  - metadata:
      name: redis-data
    spec:
      accessModes: ["ReadWriteOnce"]
      resources:
        requests:
          storage: 10Gi
```

**`k8s/orders-service-deployment.yaml`:**

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-service
  namespace: microservices
spec:
  replicas: 3
  selector:
    matchLabels:
      app: orders-service
  template:
    metadata:
      labels:
        app: orders-service
    spec:
      containers:
      - name: orders-service
        image: your-registry/orders-service:latest
        ports:
        - containerPort: 3002
        env:
        - name: NODE_ENV
          value: "production"
        - name: REDIS_HOST
          value: "redis-0.redis"
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: db-secrets
              key: orders-db-url
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3002
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3002
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: orders-service
  namespace: microservices
spec:
  selector:
    app: orders-service
  ports:
  - port: 80
    targetPort: 3002
  type: ClusterIP
```

**`k8s/ingress.yaml`:**

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: api-gateway-ingress
  namespace: microservices
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
spec:
  tls:
  - hosts:
    - api.yourdomain.com
    secretName: api-tls
  rules:
  - host: api.yourdomain.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api-gateway
            port:
              number: 80
```

**`k8s/secrets.yaml`:**

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secrets
  namespace: microservices
type: Opaque
stringData:
  orders-db-url: postgresql://user:password@postgres:5432/orders_db
  jwt-secret: your-secret-key
  redis-password: your-redis-password
```

### Deploy to Kubernetes

```bash
# Create namespace
kubectl apply -f k8s/namespace.yaml

# Create secrets
kubectl apply -f k8s/secrets.yaml

# Deploy Redis
kubectl apply -f k8s/redis-statefulset.yaml

# Deploy services
kubectl apply -f k8s/orders-service-deployment.yaml
kubectl apply -f k8s/payments-service-deployment.yaml
kubectl apply -f k8s/inventory-service-deployment.yaml

# Deploy ingress
kubectl apply -f k8s/ingress.yaml

# Check status
kubectl get pods -n microservices
kubectl get svc -n microservices

# View logs
kubectl logs -f deployment/orders-service -n microservices

# Scale deployment
kubectl scale deployment orders-service --replicas=5 -n microservices
```

### Helm Chart (Recommended)

Create `helm/microservices/values.yaml`:

```yaml
global:
  registry: your-registry.com
  tag: latest
  environment: production

redis:
  enabled: true
  cluster:
    enabled: true
    nodes: 3
  auth:
    enabled: true
    password: "redis-password"

services:
  orders:
    enabled: true
    replicas: 3
    image: orders-service
    port: 3002
    resources:
      requests:
        memory: 256Mi
        cpu: 250m
      limits:
        memory: 512Mi
        cpu: 500m
    autoscaling:
      enabled: true
      minReplicas: 2
      maxReplicas: 10
      targetCPUUtilizationPercentage: 70

  payments:
    enabled: true
    replicas: 2
    image: payments-service
    port: 3003

  inventory:
    enabled: true
    replicas: 2
    image: inventory-service
    port: 3004

ingress:
  enabled: true
  className: nginx
  host: api.yourdomain.com
  tls:
    enabled: true
    secretName: api-tls
```

Deploy with Helm:

```bash
# Install chart
helm install microservices ./helm/microservices -n microservices --create-namespace

# Upgrade
helm upgrade microservices ./helm/microservices -n microservices

# Rollback
helm rollback microservices -n microservices
```

---

## Monitoring & Logging

### Prometheus & Grafana

**`k8s/monitoring/prometheus.yaml`:**

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: prometheus-config
  namespace: microservices
data:
  prometheus.yml: |
    global:
      scrape_interval: 15s
    scrape_configs:
      - job_name: 'orders-service'
        kubernetes_sd_configs:
          - role: pod
            namespaces:
              names:
                - microservices
        relabel_configs:
          - source_labels: [__meta_kubernetes_pod_label_app]
            regex: orders-service
            action: keep
```

### ELK Stack (Logging)

Deploy Elasticsearch, Logstash, Kibana for centralized logging.

### Application Monitoring

Add to each service:

```typescript
import { collectDefaultMetrics, register, Counter, Histogram } from 'prom-client';

// Collect default metrics
collectDefaultMetrics();

// Custom metrics
const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
});

const orderCreatedCounter = new Counter({
  name: 'orders_created_total',
  help: 'Total number of orders created',
});

// Expose metrics endpoint
app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});
```

---

## CI/CD Pipeline

### GitHub Actions Example

**`.github/workflows/deploy.yml`:**

```yaml
name: Build and Deploy

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Install pnpm
        run: npm install -g pnpm
      
      - name: Install dependencies
        run: pnpm install
      
      - name: Build
        run: pnpm build
      
      - name: Run tests
        run: pnpm test
      
      - name: Build Docker images
        run: |
          docker build -t ${{ secrets.REGISTRY }}/orders-service:${{ github.sha }} -f services/orders-service/Dockerfile.prod .
          docker build -t ${{ secrets.REGISTRY }}/payments-service:${{ github.sha }} -f services/payments-service/Dockerfile.prod .
      
      - name: Push to registry
        run: |
          echo ${{ secrets.REGISTRY_PASSWORD }} | docker login -u ${{ secrets.REGISTRY_USER }} --password-stdin
          docker push ${{ secrets.REGISTRY }}/orders-service:${{ github.sha }}
          docker push ${{ secrets.REGISTRY }}/payments-service:${{ github.sha }}
      
      - name: Deploy to Kubernetes
        run: |
          kubectl set image deployment/orders-service orders-service=${{ secrets.REGISTRY }}/orders-service:${{ github.sha }} -n microservices
```

---

## Production Checklist

- [ ] Environment variables configured
- [ ] Database backups enabled
- [ ] Redis persistence configured (AOF + RDB)
- [ ] SSL/TLS certificates installed
- [ ] Rate limiting configured
- [ ] Monitoring & alerting setup
- [ ] Log aggregation configured
- [ ] Health checks implemented
- [ ] Graceful shutdown handlers
- [ ] Secrets management (Vault, AWS Secrets Manager)
- [ ] Auto-scaling configured
- [ ] Disaster recovery plan
- [ ] Security audit completed

---

**Next:** Configure your production environment and deploy!
