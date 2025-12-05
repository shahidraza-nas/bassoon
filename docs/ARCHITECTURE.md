# Microservices Architecture with Node.js, TypeScript & Redis

## 📋 Table of Contents

1. [System Overview](#system-overview)
2. [Microservices Structure](#microservices-structure)
3. [Communication Patterns](#communication-patterns)
4. [Architecture Diagram](#architecture-diagram)
5. [Tech Stack](#tech-stack)
6. [Folder Structure](#folder-structure)
7. [Code Examples](#code-examples)
8. [Message Flow & Workflows](#message-flow--workflows)
9. [Fault Tolerance & Retries](#fault-tolerance--retries)
10. [Scaling Redis](#scaling-redis)
11. [Implementation Guide](#implementation-guide)
12. [Roadmap](#roadmap)

---

## System Overview

This architecture implements an event-driven microservices system using:

- **Redis Streams** for event sourcing and message persistence
- **Redis Pub/Sub** for real-time notifications
- **BullMQ** for job queue management with Redis
- **API Gateway** for unified client interface
- **Independent microservices** with single responsibility

---

## Microservices Structure

### 1. **API Gateway Service** (Port: 3000)

**Responsibilities:**

- Single entry point for all client requests
- Request routing to appropriate microservices
- Authentication token validation
- Rate limiting and request throttling
- Response aggregation
- CORS handling

### 2. **Auth Service** (Port: 3001)

**Responsibilities:**

- User registration and login
- JWT token generation and validation
- Password hashing and verification
- Refresh token management
- User profile management
- Role-based access control (RBAC)

### 3. **Orders Service** (Port: 3002)

**Responsibilities:**

- Order creation and management
- Order status tracking
- Order history retrieval
- Publishing order events to Redis Streams
- Coordinating with Inventory and Payment services
- Order cancellation logic

### 4. **Payments Service** (Port: 3003)

**Responsibilities:**

- Payment processing (Stripe/PayPal integration)
- Payment status tracking
- Refund handling
- Publishing payment events
- Payment method management
- Transaction history

### 5. **Inventory Service** (Port: 3004)

**Responsibilities:**

- Stock level management
- Product availability checks
- Inventory reservation (hold stock during checkout)
- Stock replenishment
- Low stock alerts
- Publishing inventory events

### 6. **Notifications Service** (Port: 3005)

**Responsibilities:**

- Email notifications (via SendGrid/AWS SES)
- SMS notifications (via Twilio)
- Push notifications
- Notification templates management
- Subscribing to events from all services
- Retry failed notifications

### 7. **Analytics Service** (Port: 3006) - Optional

**Responsibilities:**

- Aggregating events for analytics
- Generating reports
- Tracking user behavior
- Business intelligence dashboards
- Data export functionality

---

## Communication Patterns

### **When to Use What?**

| Pattern | Use Case | Persistence | Multiple Consumers | Acknowledgement |
|---------|----------|-------------|-------------------|-----------------|
| **Redis Streams** | Event sourcing, order of events matters, audit trail | ✅ Yes | ✅ Yes (Consumer Groups) | ✅ Yes (XACK) |
| **Redis Pub/Sub** | Real-time notifications, ephemeral messages | ❌ No | ✅ Yes (all subscribers) | ❌ No |
| **BullMQ Queues** | Background jobs, retries, scheduled tasks | ✅ Yes | ✅ Yes (workers) | ✅ Yes |

### **Communication Strategy:**

1. **Redis Streams** → Core business events (OrderCreated, PaymentProcessed, InventoryUpdated)
2. **Redis Pub/Sub** → Real-time updates (UserOnline, LiveStockUpdate)
3. **BullMQ** → Heavy processing tasks (EmailSending, ReportGeneration, ImageProcessing)

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                           CLIENT LAYER                              │
│                     (Web, Mobile, External APIs)                    │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       API GATEWAY (Port 3000)                       │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │  Rate Limiting │ Auth Validation │ Request Routing │ CORS    │   │
│  └──────────────────────────────────────────────────────────────┘   │
└───┬────────────┬───────────┬────────────┬────────────┬──────────────┘
    │            │           │            │            │
    ▼            ▼           ▼            ▼            ▼
┌────────┐  ┌─────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
│ Auth   │  │ Orders  │ │ Payments │ │Inventory │ │ Notif.   │
│Service │  │ Service │ │ Service  │ │ Service  │ │ Service  │
│:3001   │  │  :3002  │ │  :3003   │ │  :3004   │ │  :3005   │
└───┬────┘  └────┬────┘ └─────┬────┘ └─────┬────┘ └─────┬────┘
    │            │            │            │            │
    └────────────┴────────────┴────────────┴────────────┘
                             │
                             ▼
         ┌───────────────────────────────────────────┐
         │         REDIS (Communication Hub)         │
         ├───────────────────────────────────────────┤
         │  ┌─────────────────────────────────────┐  │
         │  │    Redis Streams (Event Store)      │  │
         │  │  • orders:events                    │  │
         │  │  • payments:events                  │  │
         │  │  • inventory:events                 │  │
         │  └─────────────────────────────────────┘  │
         │  ┌─────────────────────────────────────┐  │
         │  │    Redis Pub/Sub (Real-time)        │  │
         │  │  • notifications                    │  │
         │  │  • live-updates                     │  │
         │  └─────────────────────────────────────┘  │
         │  ┌─────────────────────────────────────┐  │
         │  │    BullMQ Queues (Jobs)             │  │
         │  │  • email-queue                      │  │
         │  │  • payment-processing-queue         │  │
         │  │  • report-generation-queue          │  │
         │  └─────────────────────────────────────┘  │
         └───────────────────────────────────────────┘
                             │
                             ▼
         ┌───────────────────────────────────────────┐
         │         Database Layer (Per Service)      │
         ├───────────────────────────────────────────┤
         │  PostgreSQL / MongoDB (Service-specific)  │
         └───────────────────────────────────────────┘

EVENT FLOW EXAMPLE:
1. Client → API Gateway → Orders Service (Create Order)
2. Orders Service → Redis Stream (OrderCreated event)
3. Payments Service ← Consumes OrderCreated → Process Payment
4. Payments Service → Redis Stream (PaymentProcessed event)
5. Inventory Service ← Consumes PaymentProcessed → Deduct Stock
6. Notifications Service ← Consumes all events → Send emails/SMS
```

---

## Tech Stack

### Core Technologies

- **Runtime:** Node.js 20.x LTS
- **Language:** TypeScript 5.x
- **Framework:** Express.js (API) / Fastify (high performance alternative)
- **Message Broker:** Redis 7.x
- **Queue System:** BullMQ 5.x
- **Database:** PostgreSQL 16 (primary), MongoDB (optional for analytics)
- **ORM:** Prisma (PostgreSQL) / TypeORM (alternative)
- **Validation:** Zod / Joi
- **Authentication:** JWT (jsonwebtoken)
- **Logging:** Winston / Pino
- **Monitoring:** Prometheus + Grafana (optional)
- **Testing:** Jest + Supertest
- **Documentation:** Swagger/OpenAPI

### Development Tools

- **Package Manager:** pnpm (faster than npm/yarn)
- **Containerization:** Docker + Docker Compose
- **Process Manager:** PM2 (production)
- **Linting:** ESLint + Prettier
- **Git Hooks:** Husky

---

## Folder Structure

### **Monorepo Structure (Recommended)**

```
ms/
├── services/
│   ├── api-gateway/
│   ├── auth-service/
│   ├── orders-service/
│   ├── payments-service/
│   ├── inventory-service/
│   └── notifications-service/
├── shared/
│   ├── types/              # Shared TypeScript types
│   ├── utils/              # Common utilities
│   ├── config/             # Shared configuration
│   └── redis-client/       # Redis connection wrapper
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

### **Individual Microservice Structure**

```
orders-service/
├── src/
│   ├── config/
│   │   ├── index.ts           # Configuration loader
│   │   └── database.ts        # Database connection
│   ├── controllers/
│   │   └── order.controller.ts
│   ├── services/
│   │   ├── order.service.ts   # Business logic
│   │   └── event.service.ts   # Redis event handling
│   ├── repositories/
│   │   └── order.repository.ts # Data access layer
│   ├── models/
│   │   └── order.model.ts     # Database models
│   ├── events/
│   │   ├── producers/
│   │   │   └── order.producer.ts  # Publish events to Redis
│   │   └── consumers/
│   │       └── payment.consumer.ts # Consume events from Redis
│   ├── queues/
│   │   ├── order-processing.queue.ts
│   │   └── workers/
│   │       └── order-processing.worker.ts
│   ├── routes/
│   │   └── order.routes.ts
│   ├── middlewares/
│   │   ├── auth.middleware.ts
│   │   ├── validation.middleware.ts
│   │   └── error.middleware.ts
│   ├── utils/
│   │   ├── logger.ts
│   │   └── error-handler.ts
│   ├── types/
│   │   └── index.ts
│   ├── app.ts                 # Express app setup
│   └── server.ts              # Server entry point
├── tests/
│   ├── unit/
│   └── integration/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── .env.example
├── .eslintrc.js
├── tsconfig.json
├── package.json
├── Dockerfile
└── README.md
```

---

## Code Examples

### **1. Shared Redis Client Setup**

**`shared/redis-client/index.ts`**

```typescript
import Redis from 'ioredis';
import { Logger } from 'winston';

export class RedisClient {
  private static instance: Redis;
  private static pubClient: Redis;
  private static subClient: Redis;

  static getInstance(): Redis {
    if (!this.instance) {
      this.instance = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        maxRetriesPerRequest: 3,
        retryStrategy: (times) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
      });

      this.instance.on('connect', () => {
        console.log('✅ Redis connected');
      });

      this.instance.on('error', (err) => {
        console.error('❌ Redis error:', err);
      });
    }
    return this.instance;
  }

  static getPubClient(): Redis {
    if (!this.pubClient) {
      this.pubClient = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      });
    }
    return this.pubClient;
  }

  static getSubClient(): Redis {
    if (!this.subClient) {
      this.subClient = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      });
    }
    return this.subClient;
  }

  static async disconnect(): Promise<void> {
    await this.instance?.quit();
    await this.pubClient?.quit();
    await this.subClient?.quit();
  }
}
```

### **2. Publishing Events to Redis Stream**

**`orders-service/src/events/producers/order.producer.ts`**

```typescript
import { RedisClient } from '@shared/redis-client';
import { Logger } from 'winston';
import { logger } from '../../utils/logger';

export enum OrderEventType {
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_CONFIRMED = 'ORDER_CONFIRMED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
  ORDER_COMPLETED = 'ORDER_COMPLETED',
}

export interface OrderEvent {
  eventId: string;
  eventType: OrderEventType;
  timestamp: string;
  data: {
    orderId: string;
    userId: string;
    items: Array<{
      productId: string;
      quantity: number;
      price: number;
    }>;
    totalAmount: number;
    status: string;
    metadata?: Record<string, any>;
  };
}

export class OrderEventProducer {
  private redis = RedisClient.getInstance();
  private streamName = 'orders:events';

  async publishOrderCreated(orderData: OrderEvent['data']): Promise<string> {
    try {
      const event: OrderEvent = {
        eventId: `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        eventType: OrderEventType.ORDER_CREATED,
        timestamp: new Date().toISOString(),
        data: orderData,
      };

      // Add event to Redis Stream
      const messageId = await this.redis.xadd(
        this.streamName,
        '*', // Auto-generate ID
        'eventType', event.eventType,
        'eventId', event.eventId,
        'timestamp', event.timestamp,
        'payload', JSON.stringify(event.data)
      );

      logger.info(`📤 Order event published to stream`, {
        streamName: this.streamName,
        messageId,
        eventType: event.eventType,
        orderId: orderData.orderId,
      });

      return messageId;
    } catch (error) {
      logger.error('❌ Failed to publish order event', { error });
      throw error;
    }
  }

  async publishOrderConfirmed(orderId: string, userId: string): Promise<string> {
    const event: Partial<OrderEvent> = {
      eventId: `order-confirmed-${Date.now()}`,
      eventType: OrderEventType.ORDER_CONFIRMED,
      timestamp: new Date().toISOString(),
      data: { orderId, userId } as any,
    };

    const messageId = await this.redis.xadd(
      this.streamName,
      '*',
      'eventType', event.eventType!,
      'eventId', event.eventId!,
      'timestamp', event.timestamp!,
      'payload', JSON.stringify(event.data)
    );

    logger.info(`📤 Order confirmed event published`, { messageId, orderId });
    return messageId;
  }

  // Get stream length (monitoring)
  async getStreamLength(): Promise<number> {
    return await this.redis.xlen(this.streamName);
  }

  // Trim old events (cleanup)
  async trimStream(maxLength: number = 10000): Promise<number> {
    return await this.redis.xtrim(this.streamName, 'MAXLEN', '~', maxLength);
  }
}
```

### **3. Consuming Events from Redis Stream**

**`payments-service/src/events/consumers/order.consumer.ts`**

```typescript
import { RedisClient } from '@shared/redis-client';
import { logger } from '../../utils/logger';
import { PaymentService } from '../../services/payment.service';

export class OrderEventConsumer {
  private redis = RedisClient.getInstance();
  private streamName = 'orders:events';
  private groupName = 'payments-service-group';
  private consumerName = `payment-consumer-${process.env.HOSTNAME || 'local'}`;
  private paymentService: PaymentService;
  private isRunning = false;

  constructor() {
    this.paymentService = new PaymentService();
  }

  async start(): Promise<void> {
    // Create consumer group if it doesn't exist
    try {
      await this.redis.xgroup(
        'CREATE',
        this.streamName,
        this.groupName,
        '0', // Start from beginning
        'MKSTREAM' // Create stream if it doesn't exist
      );
      logger.info(`✅ Consumer group created: ${this.groupName}`);
    } catch (error: any) {
      if (error.message.includes('BUSYGROUP')) {
        logger.info(`ℹ️ Consumer group already exists: ${this.groupName}`);
      } else {
        throw error;
      }
    }

    this.isRunning = true;
    this.consume();
  }

  private async consume(): Promise<void> {
    while (this.isRunning) {
      try {
        // Read messages from the stream
        const messages = await this.redis.xreadgroup(
          'GROUP',
          this.groupName,
          this.consumerName,
          'BLOCK',
          5000, // Block for 5 seconds
          'COUNT',
          10, // Process 10 messages at a time
          'STREAMS',
          this.streamName,
          '>' // Only new messages
        );

        if (messages && messages.length > 0) {
          for (const [stream, streamMessages] of messages) {
            for (const [messageId, fields] of streamMessages) {
              await this.processMessage(messageId as string, fields as string[]);
            }
          }
        }
      } catch (error) {
        logger.error('❌ Error consuming messages', { error });
        await this.sleep(5000); // Wait before retrying
      }
    }
  }

  private async processMessage(messageId: string, fields: string[]): Promise<void> {
    try {
      // Parse message fields
      const message: Record<string, string> = {};
      for (let i = 0; i < fields.length; i += 2) {
        message[fields[i]] = fields[i + 1];
      }

      const eventType = message.eventType;
      const payload = JSON.parse(message.payload);

      logger.info(`📥 Processing order event`, {
        messageId,
        eventType,
        orderId: payload.orderId,
      });

      // Handle different event types
      switch (eventType) {
        case 'ORDER_CREATED':
          await this.handleOrderCreated(payload);
          break;
        case 'ORDER_CONFIRMED':
          await this.handleOrderConfirmed(payload);
          break;
        case 'ORDER_CANCELLED':
          await this.handleOrderCancelled(payload);
          break;
        default:
          logger.warn(`⚠️ Unknown event type: ${eventType}`);
      }

      // Acknowledge the message
      await this.redis.xack(this.streamName, this.groupName, messageId);
      logger.info(`✅ Message acknowledged`, { messageId });
    } catch (error) {
      logger.error('❌ Error processing message', { messageId, error });
      // Message will remain in pending list and can be retried
    }
  }

  private async handleOrderCreated(payload: any): Promise<void> {
    logger.info(`💳 Processing payment for order: ${payload.orderId}`);
    
    // Process payment
    await this.paymentService.processPayment({
      orderId: payload.orderId,
      userId: payload.userId,
      amount: payload.totalAmount,
      items: payload.items,
    });
  }

  private async handleOrderConfirmed(payload: any): Promise<void> {
    logger.info(`✅ Order confirmed: ${payload.orderId}`);
    // Update payment status if needed
  }

  private async handleOrderCancelled(payload: any): Promise<void> {
    logger.info(`❌ Order cancelled: ${payload.orderId}`);
    // Process refund if payment was already made
    await this.paymentService.processRefund(payload.orderId);
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    logger.info('🛑 Stopping consumer...');
  }

  // Claim pending messages (for fault tolerance)
  async claimPendingMessages(idleTime: number = 60000): Promise<void> {
    try {
      const pending = await this.redis.xpending(
        this.streamName,
        this.groupName,
        '-',
        '+',
        10,
        this.consumerName
      );

      if (pending && pending.length > 0) {
        const messageIds = pending.map((p: any) => p[0]);
        const claimed = await this.redis.xclaim(
          this.streamName,
          this.groupName,
          this.consumerName,
          idleTime,
          ...messageIds
        );

        logger.info(`🔄 Claimed ${claimed.length} pending messages`);
      }
    } catch (error) {
      logger.error('❌ Error claiming pending messages', { error });
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
```

### **4. BullMQ Queue Setup & Worker**

**`notifications-service/src/queues/email.queue.ts`**

```typescript
import { Queue, QueueOptions } from 'bullmq';
import { RedisClient } from '@shared/redis-client';

export interface EmailJobData {
  to: string;
  subject: string;
  template: string;
  data: Record<string, any>;
  priority?: number;
}

const queueOptions: QueueOptions = {
  connection: RedisClient.getInstance(),
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
    removeOnComplete: {
      age: 24 * 3600, // Keep completed jobs for 24 hours
      count: 1000,
    },
    removeOnFail: {
      age: 7 * 24 * 3600, // Keep failed jobs for 7 days
    },
  },
};

export class EmailQueue {
  private queue: Queue<EmailJobData>;

  constructor() {
    this.queue = new Queue<EmailJobData>('email-queue', queueOptions);
  }

  async addEmailJob(data: EmailJobData, options?: { delay?: number }): Promise<void> {
    await this.queue.add('send-email', data, {
      priority: data.priority || 1,
      delay: options?.delay || 0,
    });
  }

  async addBulkEmailJobs(jobs: EmailJobData[]): Promise<void> {
    await this.queue.addBulk(
      jobs.map((job) => ({
        name: 'send-email',
        data: job,
        opts: { priority: job.priority || 1 },
      }))
    );
  }

  // Schedule email for later
  async scheduleEmail(data: EmailJobData, sendAt: Date): Promise<void> {
    const delay = sendAt.getTime() - Date.now();
    await this.addEmailJob(data, { delay: Math.max(0, delay) });
  }

  getQueue(): Queue<EmailJobData> {
    return this.queue;
  }

  async getJobCounts(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    return await this.queue.getJobCounts();
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
```

**`notifications-service/src/queues/workers/email.worker.ts`**

```typescript
import { Worker, Job } from 'bullmq';
import { RedisClient } from '@shared/redis-client';
import { EmailJobData } from '../email.queue';
import { EmailService } from '../../services/email.service';
import { logger } from '../../utils/logger';

export class EmailWorker {
  private worker: Worker<EmailJobData>;
  private emailService: EmailService;

  constructor() {
    this.emailService = new EmailService();

    this.worker = new Worker<EmailJobData>(
      'email-queue',
      async (job: Job<EmailJobData>) => {
        return await this.processEmailJob(job);
      },
      {
        connection: RedisClient.getInstance(),
        concurrency: 5, // Process 5 jobs simultaneously
        limiter: {
          max: 10, // Maximum 10 jobs
          duration: 1000, // per second (rate limiting)
        },
      }
    );

    this.setupEventHandlers();
  }

  private async processEmailJob(job: Job<EmailJobData>): Promise<void> {
    const { to, subject, template, data } = job.data;

    logger.info(`📧 Processing email job`, {
      jobId: job.id,
      to,
      subject,
      attempt: job.attemptsMade + 1,
    });

    try {
      // Send email using your email service
      await this.emailService.sendTemplatedEmail({
        to,
        subject,
        template,
        data,
      });

      logger.info(`✅ Email sent successfully`, { jobId: job.id, to });
    } catch (error) {
      logger.error(`❌ Failed to send email`, {
        jobId: job.id,
        to,
        error,
        attempt: job.attemptsMade + 1,
      });
      throw error; // This will trigger a retry
    }
  }

  private setupEventHandlers(): void {
    this.worker.on('completed', (job) => {
      logger.info(`✅ Job completed`, { jobId: job.id });
    });

    this.worker.on('failed', (job, err) => {
      logger.error(`❌ Job failed`, {
        jobId: job?.id,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    this.worker.on('error', (err) => {
      logger.error(`❌ Worker error`, { error: err });
    });

    this.worker.on('stalled', (jobId) => {
      logger.warn(`⚠️ Job stalled`, { jobId });
    });
  }

  async close(): Promise<void> {
    await this.worker.close();
  }
}
```

### **5. Redis Pub/Sub Implementation**

**`shared/redis-client/pubsub.ts`**

```typescript
import { RedisClient } from './index';
import { logger } from '../utils/logger';

export class RedisPubSub {
  private publisher = RedisClient.getPubClient();
  private subscriber = RedisClient.getSubClient();
  private handlers: Map<string, Set<(message: any) => void>> = new Map();

  async publish(channel: string, message: any): Promise<number> {
    try {
      const payload = JSON.stringify(message);
      const subscribersCount = await this.publisher.publish(channel, payload);
      
      logger.info(`📢 Published to channel: ${channel}`, {
        subscribersCount,
        messagePreview: payload.substring(0, 100),
      });

      return subscribersCount;
    } catch (error) {
      logger.error(`❌ Failed to publish to ${channel}`, { error });
      throw error;
    }
  }

  async subscribe(channel: string, handler: (message: any) => void): Promise<void> {
    if (!this.handlers.has(channel)) {
      this.handlers.set(channel, new Set());
      
      await this.subscriber.subscribe(channel, (err) => {
        if (err) {
          logger.error(`❌ Failed to subscribe to ${channel}`, { error: err });
        } else {
          logger.info(`✅ Subscribed to channel: ${channel}`);
        }
      });
    }

    this.handlers.get(channel)!.add(handler);

    // Set up message handler
    this.subscriber.on('message', (ch, message) => {
      if (ch === channel) {
        try {
          const parsedMessage = JSON.parse(message);
          const channelHandlers = this.handlers.get(ch);
          
          if (channelHandlers) {
            channelHandlers.forEach((h) => h(parsedMessage));
          }
        } catch (error) {
          logger.error(`❌ Error parsing message from ${ch}`, { error });
        }
      }
    });
  }

  async unsubscribe(channel: string, handler?: (message: any) => void): Promise<void> {
    if (handler) {
      this.handlers.get(channel)?.delete(handler);
      
      if (this.handlers.get(channel)?.size === 0) {
        await this.subscriber.unsubscribe(channel);
        this.handlers.delete(channel);
        logger.info(`🔕 Unsubscribed from channel: ${channel}`);
      }
    } else {
      await this.subscriber.unsubscribe(channel);
      this.handlers.delete(channel);
      logger.info(`🔕 Unsubscribed from channel: ${channel}`);
    }
  }

  async psubscribe(pattern: string, handler: (channel: string, message: any) => void): Promise<void> {
    await this.subscriber.psubscribe(pattern);
    
    this.subscriber.on('pmessage', (pat, channel, message) => {
      if (pat === pattern) {
        try {
          const parsedMessage = JSON.parse(message);
          handler(channel, parsedMessage);
        } catch (error) {
          logger.error(`❌ Error parsing pmessage from ${channel}`, { error });
        }
      }
    });

    logger.info(`✅ Subscribed to pattern: ${pattern}`);
  }
}
```

**Usage in Notifications Service:**

```typescript
import { RedisPubSub } from '@shared/redis-client/pubsub';

export class NotificationListener {
  private pubsub = new RedisPubSub();

  async start(): Promise<void> {
    // Subscribe to real-time notifications
    await this.pubsub.subscribe('user:notifications', async (message) => {
      console.log('🔔 New notification:', message);
      // Send push notification, websocket message, etc.
    });

    // Subscribe to all inventory updates using pattern
    await this.pubsub.psubscribe('inventory:*', async (channel, message) => {
      console.log(`📦 Inventory update on ${channel}:`, message);
      // Notify interested users
    });
  }
}
```

### **6. Complete Order Creation Flow**

**`orders-service/src/controllers/order.controller.ts`**

```typescript
import { Request, Response } from 'express';
import { OrderService } from '../services/order.service';
import { OrderEventProducer } from '../events/producers/order.producer';
import { logger } from '../utils/logger';

export class OrderController {
  private orderService = new OrderService();
  private eventProducer = new OrderEventProducer();

  async createOrder(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user.id; // From auth middleware
      const { items, shippingAddress, paymentMethod } = req.body;

      logger.info(`📝 Creating order for user: ${userId}`);

      // 1. Validate and create order in database
      const order = await this.orderService.createOrder({
        userId,
        items,
        shippingAddress,
        paymentMethod,
      });

      // 2. Publish OrderCreated event to Redis Stream
      await this.eventProducer.publishOrderCreated({
        orderId: order.id,
        userId: order.userId,
        items: order.items,
        totalAmount: order.totalAmount,
        status: order.status,
        metadata: {
          shippingAddress,
          paymentMethod,
        },
      });

      logger.info(`✅ Order created successfully`, { orderId: order.id });

      res.status(201).json({
        success: true,
        data: order,
        message: 'Order created successfully',
      });
    } catch (error: any) {
      logger.error(`❌ Failed to create order`, { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to create order',
        error: error.message,
      });
    }
  }
}
```

**Event Flow:**

```
1. Client Request → API Gateway → Orders Service
   POST /api/orders
   { items: [...], shippingAddress: {...}, paymentMethod: "stripe" }

2. Orders Service:
   ├─ Validate request
   ├─ Save order to database (status: PENDING)
   └─ Publish "ORDER_CREATED" event to Redis Stream

3. Payments Service (Consumer):
   ├─ Receives "ORDER_CREATED" event
   ├─ Process payment with Stripe/PayPal
   ├─ If successful: Publish "PAYMENT_PROCESSED" event
   └─ If failed: Publish "PAYMENT_FAILED" event

4. Inventory Service (Consumer):
   ├─ Receives "PAYMENT_PROCESSED" event
   ├─ Deduct stock from inventory
   ├─ Publish "INVENTORY_UPDATED" event
   └─ If insufficient stock: Publish "INVENTORY_FAILED" event

5. Orders Service (Consumer):
   ├─ Receives "PAYMENT_PROCESSED" event
   └─ Update order status to CONFIRMED

6. Notifications Service (Consumer):
   ├─ Receives all events (ORDER_CREATED, PAYMENT_PROCESSED, INVENTORY_UPDATED)
   ├─ Add email jobs to BullMQ queue
   └─ Email worker sends confirmation emails

7. Real-time Updates (Pub/Sub):
   └─ Publish to "order:status:{orderId}" for live updates to client
```

---

## Message Flow & Workflows

### **Workflow 1: Order Creation → Payment → Inventory → Notification**

```typescript
// Step-by-step breakdown:

// ORDERS SERVICE
async function createOrder(orderData) {
  // 1. Create order record
  const order = await db.orders.create({
    userId: orderData.userId,
    items: orderData.items,
    status: 'PENDING',
    totalAmount: calculateTotal(orderData.items)
  });

  // 2. Publish to Redis Stream
  await redis.xadd('orders:events', '*',
    'eventType', 'ORDER_CREATED',
    'payload', JSON.stringify({ orderId: order.id, ...orderData })
  );

  // 3. Publish to Pub/Sub for real-time UI updates
  await pubsub.publish(`order:${order.id}`, {
    status: 'PENDING',
    message: 'Order created successfully'
  });

  return order;
}

// PAYMENTS SERVICE (Consumer)
async function handleOrderCreated(event) {
  const { orderId, totalAmount, paymentMethod } = event.data;

  try {
    // 1. Process payment
    const payment = await stripe.charges.create({
      amount: totalAmount * 100,
      currency: 'usd',
      source: paymentMethod,
    });

    // 2. Save payment record
    await db.payments.create({
      orderId,
      amount: totalAmount,
      status: 'SUCCESS',
      transactionId: payment.id
    });

    // 3. Publish PAYMENT_PROCESSED event
    await redis.xadd('payments:events', '*',
      'eventType', 'PAYMENT_PROCESSED',
      'payload', JSON.stringify({
        orderId,
        paymentId: payment.id,
        amount: totalAmount
      })
    );

    // 4. Real-time update
    await pubsub.publish(`order:${orderId}`, {
      status: 'PAYMENT_CONFIRMED',
      message: 'Payment processed successfully'
    });

  } catch (error) {
    // Publish payment failure
    await redis.xadd('payments:events', '*',
      'eventType', 'PAYMENT_FAILED',
      'payload', JSON.stringify({ orderId, error: error.message })
    );
  }
}

// INVENTORY SERVICE (Consumer)
async function handlePaymentProcessed(event) {
  const { orderId } = event.data;

  // 1. Get order items
  const order = await fetchOrderDetails(orderId);

  // 2. Reserve inventory
  for (const item of order.items) {
    await db.inventory.decrement({
      where: { productId: item.productId },
      quantity: item.quantity
    });
  }

  // 3. Publish inventory update
  await redis.xadd('inventory:events', '*',
    'eventType', 'INVENTORY_UPDATED',
    'payload', JSON.stringify({ orderId, items: order.items })
  );

  // 4. Real-time stock update
  await pubsub.publish('inventory:stock-update', {
    products: order.items.map(i => i.productId)
  });
}

// NOTIFICATIONS SERVICE (Consumer)
async function handleAllEvents(event) {
  const { eventType, orderId } = event;

  switch (eventType) {
    case 'ORDER_CREATED':
      // Add email job to queue (async)
      await emailQueue.add('send-email', {
        to: event.data.userEmail,
        template: 'order-confirmation',
        data: { orderId, items: event.data.items }
      });
      break;

    case 'PAYMENT_PROCESSED':
      await emailQueue.add('send-email', {
        to: event.data.userEmail,
        template: 'payment-success',
        data: { orderId, amount: event.data.amount }
      });
      break;

    case 'INVENTORY_UPDATED':
      await emailQueue.add('send-email', {
        to: event.data.userEmail,
        template: 'order-shipped',
        data: { orderId, trackingNumber: generateTracking() }
      });
      break;
  }
}
```

### **Workflow 2: Scheduled Jobs (Polling & Cron)**

**`inventory-service/src/jobs/low-stock-alert.job.ts`**

```typescript
import { Queue } from 'bullmq';
import { RedisClient } from '@shared/redis-client';

export class LowStockAlertJob {
  private queue: Queue;

  constructor() {
    this.queue = new Queue('inventory-jobs', {
      connection: RedisClient.getInstance(),
    });

    this.setupRecurringJob();
  }

  private async setupRecurringJob(): Promise<void> {
    // Run every 6 hours
    await this.queue.add(
      'check-low-stock',
      {},
      {
        repeat: {
          pattern: '0 */6 * * *', // Cron: every 6 hours
        },
      }
    );

    console.log('✅ Low stock alert job scheduled');
  }
}

// Worker
import { Worker } from 'bullmq';

const worker = new Worker(
  'inventory-jobs',
  async (job) => {
    if (job.name === 'check-low-stock') {
      const lowStockProducts = await db.products.findMany({
        where: { quantity: { lte: 10 } }
      });

      for (const product of lowStockProducts) {
        await pubsub.publish('inventory:low-stock', {
          productId: product.id,
          currentStock: product.quantity,
          threshold: 10
        });
      }
    }
  },
  { connection: RedisClient.getInstance() }
);
```

---

## Fault Tolerance & Retries

### **1. Redis Stream Consumer Groups (Built-in Fault Tolerance)**

**Features:**

- ✅ Messages are acknowledged only after successful processing
- ✅ Failed messages remain in pending list
- ✅ Automatic retry with `XCLAIM` for stale messages
- ✅ Multiple consumers in same group (load balancing)

**Implementation:**

```typescript
// Claim pending messages that have been idle for 60 seconds
async function claimPendingMessages() {
  const pending = await redis.xpending(
    'orders:events',
    'payments-group',
    '-', '+', 10
  );

  if (pending.length > 0) {
    const messageIds = pending.map(p => p[0]);
    const claimed = await redis.xclaim(
      'orders:events',
      'payments-group',
      'consumer-1',
      60000, // 60 seconds idle time
      ...messageIds
    );
    
    // Process claimed messages
    for (const message of claimed) {
      await processMessage(message);
    }
  }
}

// Run this periodically
setInterval(claimPendingMessages, 30000); // Every 30 seconds
```

### **2. BullMQ Retries with Exponential Backoff**

```typescript
const queue = new Queue('email-queue', {
  defaultJobOptions: {
    attempts: 5, // Retry up to 5 times
    backoff: {
      type: 'exponential',
      delay: 2000, // Start with 2 seconds
    },
  },
});

// Retry delays: 2s → 4s → 8s → 16s → 32s
```

### **3. Dead Letter Queue (DLQ)**

```typescript
// After all retries fail, move to DLQ
worker.on('failed', async (job, err) => {
  if (job && job.attemptsMade >= job.opts.attempts!) {
    await dlqQueue.add('failed-email', {
      originalJob: job.data,
      error: err.message,
      failedAt: new Date().toISOString(),
    });
    
    logger.error('Job moved to DLQ', { jobId: job.id });
  }
});
```

### **4. Circuit Breaker Pattern**

```typescript
import CircuitBreaker from 'opossum';

const breaker = new CircuitBreaker(paymentService.processPayment, {
  timeout: 5000, // 5 seconds
  errorThresholdPercentage: 50,
  resetTimeout: 30000, // 30 seconds
});

breaker.fallback(() => {
  return { status: 'PENDING', message: 'Payment service unavailable' };
});

breaker.on('open', () => {
  logger.warn('⚠️ Circuit breaker opened for payment service');
});
```

### **5. Idempotency Keys**

```typescript
// Prevent duplicate processing
async function processPayment(orderId: string, idempotencyKey: string) {
  const existing = await redis.get(`payment:${idempotencyKey}`);
  
  if (existing) {
    return JSON.parse(existing); // Return cached result
  }

  const result = await stripe.charges.create({
    amount: 1000,
    currency: 'usd',
    idempotency_key: idempotencyKey,
  });

  await redis.setex(`payment:${idempotencyKey}`, 86400, JSON.stringify(result));
  return result;
}
```

---

## Scaling Redis

### **Single Node vs Redis Cluster**

| Aspect | Single Node | Redis Cluster |
|--------|-------------|---------------|
| **Use Case** | Development, small scale (<10k req/s) | Production, high scale (>10k req/s) |
| **Data Size** | < 25GB | Unlimited (sharded) |
| **Availability** | Single point of failure | High availability (3+ masters) |
| **Setup Complexity** | Simple | Complex |
| **Cost** | Low | Medium-High |

### **When to Use Redis Cluster:**

- ✅ Traffic > 10,000 requests/second
- ✅ Data size > 25GB
- ✅ Need horizontal scaling
- ✅ High availability required (99.9%+ uptime)

### **Redis Cluster Setup (docker-compose.yml):**

```yaml
version: '3.8'

services:
  redis-node-1:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "7001:6379"
    volumes:
      - redis-node-1-data:/data

  redis-node-2:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "7002:6379"
    volumes:
      - redis-node-2-data:/data

  redis-node-3:
    image: redis:7-alpine
    command: redis-server --cluster-enabled yes --cluster-config-file nodes.conf --cluster-node-timeout 5000 --appendonly yes
    ports:
      - "7003:6379"
    volumes:
      - redis-node-3-data:/data

volumes:
  redis-node-1-data:
  redis-node-2-data:
  redis-node-3-data:
```

### **When to Integrate Kafka or RabbitMQ:**

**Stick with Redis if:**

- Events are relatively small (<1MB)
- Event retention < 7 days
- Traffic < 100k events/second
- Simple use cases

**Migrate to Kafka when:**

- ✅ Need long-term event storage (weeks/months)
- ✅ Complex stream processing (joins, aggregations)
- ✅ Traffic > 100k events/second
- ✅ Need exactly-once semantics
- ✅ Large message sizes (>1MB)

**Migrate to RabbitMQ when:**

- ✅ Need complex routing (topic exchanges, fanout)
- ✅ Priority queues required
- ✅ Strong delivery guarantees needed
- ✅ Per-message TTL and dead-letter exchanges

**Hybrid Approach (Recommended for Large Scale):**

```
Redis Streams → Hot data (real-time events, last 7 days)
Kafka → Cold data (event sourcing, analytics, long-term storage)
RabbitMQ → Critical workflows (payments, orders) with complex routing
```

---

## Implementation Guide

### **Step 1: Project Setup**

```bash
# Create project directory
mkdir microservices-system
cd microservices-system

# Initialize monorepo
npm init -y
npm install -g pnpm

# Create workspace structure
mkdir -p services/{api-gateway,auth-service,orders-service,payments-service,inventory-service,notifications-service}
mkdir -p shared/{types,utils,config,redis-client}

# Create pnpm-workspace.yaml
cat > pnpm-workspace.yaml << EOF
packages:
  - 'services/*'
  - 'shared/*'
EOF
```

### **Step 2: Install Dependencies**

**Root package.json:**

```json
{
  "name": "microservices-system",
  "version": "1.0.0",
  "scripts": {
    "dev": "concurrently \"pnpm --filter api-gateway dev\" \"pnpm --filter auth-service dev\" \"pnpm --filter orders-service dev\"",
    "build": "pnpm -r build",
    "test": "pnpm -r test"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "concurrently": "^8.2.2",
    "typescript": "^5.3.3"
  }
}
```

**Service package.json template:**

```json
{
  "name": "orders-service",
  "version": "1.0.0",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "test": "jest"
  },
  "dependencies": {
    "express": "^4.18.2",
    "ioredis": "^5.3.2",
    "bullmq": "^5.1.0",
    "zod": "^3.22.4",
    "winston": "^3.11.0",
    "dotenv": "^16.3.1",
    "@prisma/client": "^5.7.0"
  },
  "devDependencies": {
    "@types/express": "^4.17.21",
    "tsx": "^4.7.0",
    "prisma": "^5.7.0",
    "jest": "^29.7.0"
  }
}
```

### **Step 3: Docker Compose for Local Development**

**`docker-compose.yml`:**

```yaml
version: '3.8'

services:
  # Redis
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    command: redis-server --appendonly yes

  # PostgreSQL for services
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: admin123
      POSTGRES_MULTIPLE_DATABASES: auth_db,orders_db,payments_db,inventory_db
    ports:
      - "5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./scripts/init-databases.sh:/docker-entrypoint-initdb.d/init-databases.sh

  # API Gateway
  api-gateway:
    build:
      context: ./services/api-gateway
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - REDIS_PORT=6379
    depends_on:
      - redis
    volumes:
      - ./services/api-gateway:/app
      - /app/node_modules

  # Auth Service
  auth-service:
    build:
      context: ./services/auth-service
      dockerfile: Dockerfile
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - DATABASE_URL=postgresql://admin:admin123@postgres:5432/auth_db
    depends_on:
      - redis
      - postgres
    volumes:
      - ./services/auth-service:/app
      - /app/node_modules

  # Orders Service
  orders-service:
    build:
      context: ./services/orders-service
      dockerfile: Dockerfile
    ports:
      - "3002:3002"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - DATABASE_URL=postgresql://admin:admin123@postgres:5432/orders_db
    depends_on:
      - redis
      - postgres
    volumes:
      - ./services/orders-service:/app
      - /app/node_modules

  # Payments Service
  payments-service:
    build:
      context: ./services/payments-service
      dockerfile: Dockerfile
    ports:
      - "3003:3003"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - DATABASE_URL=postgresql://admin:admin123@postgres:5432/payments_db
      - STRIPE_SECRET_KEY=sk_test_xxx
    depends_on:
      - redis
      - postgres
    volumes:
      - ./services/payments-service:/app
      - /app/node_modules

  # Inventory Service
  inventory-service:
    build:
      context: ./services/inventory-service
      dockerfile: Dockerfile
    ports:
      - "3004:3004"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - DATABASE_URL=postgresql://admin:admin123@postgres:5432/inventory_db
    depends_on:
      - redis
      - postgres
    volumes:
      - ./services/inventory-service:/app
      - /app/node_modules

  # Notifications Service
  notifications-service:
    build:
      context: ./services/notifications-service
      dockerfile: Dockerfile
    ports:
      - "3005:3005"
    environment:
      - NODE_ENV=development
      - REDIS_HOST=redis
      - SENDGRID_API_KEY=SG.xxx
      - TWILIO_ACCOUNT_SID=ACxxx
      - TWILIO_AUTH_TOKEN=xxx
    depends_on:
      - redis
    volumes:
      - ./services/notifications-service:/app
      - /app/node_modules

volumes:
  redis-data:
  postgres-data:
```

### **Step 4: Service Dockerfile Template**

**`services/orders-service/Dockerfile`:**

```dockerfile
FROM node:20-alpine

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Copy package files
COPY package.json pnpm-lock.yaml ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build TypeScript
RUN pnpm build

# Expose port
EXPOSE 3002

# Start service
CMD ["pnpm", "start"]
```

### **Step 5: Initialize Services**

```bash
# Start all services
docker-compose up -d

# Check logs
docker-compose logs -f orders-service

# Run database migrations
docker-compose exec orders-service pnpm prisma migrate dev

# Stop all services
docker-compose down
```

### **Step 6: Testing the System**

**Create Order API Test:**

```bash
# 1. Register user
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123",
    "name": "John Doe"
  }'

# 2. Login
TOKEN=$(curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "password123"
  }' | jq -r '.token')

# 3. Create order
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "items": [
      { "productId": "prod_123", "quantity": 2, "price": 29.99 },
      { "productId": "prod_456", "quantity": 1, "price": 49.99 }
    ],
    "shippingAddress": {
      "street": "123 Main St",
      "city": "New York",
      "zipCode": "10001"
    },
    "paymentMethod": "stripe_card_xxx"
  }'

# 4. Monitor Redis Streams
redis-cli XREAD COUNT 10 STREAMS orders:events 0

# 5. Check queue status
redis-cli LLEN bull:email-queue:wait
```

---

## Roadmap

### **Phase 1: MVP (Weeks 1-4)**

- ✅ Setup basic microservices architecture
- ✅ Implement Redis Streams for events
- ✅ Setup BullMQ for background jobs
- ✅ Basic API Gateway with routing
- ✅ Auth service with JWT
- ✅ Order creation flow
- ✅ Docker Compose for local dev

### **Phase 2: Production Ready (Weeks 5-8)**

- ⬜ Add comprehensive error handling
- ⬜ Implement circuit breakers
- ⬜ Add monitoring (Prometheus + Grafana)
- ⬜ Implement rate limiting
- ⬜ Add request tracing (OpenTelemetry)
- ⬜ Setup CI/CD pipelines
- ⬜ Add integration tests
- ⬜ Setup Redis Cluster

### **Phase 3: Scaling (Weeks 9-12)**

- ⬜ Implement API Gateway caching
- ⬜ Add read replicas for databases
- ⬜ Implement CQRS pattern
- ⬜ Add event replay capability
- ⬜ Setup Kubernetes deployment
- ⬜ Implement auto-scaling
- ⬜ Add distributed tracing

### **Phase 4: Advanced Features (Weeks 13+)**

- ⬜ Migrate to Kafka for high-volume events
- ⬜ Add GraphQL API Gateway
- ⬜ Implement saga pattern for complex transactions
- ⬜ Add real-time dashboard with WebSockets
- ⬜ Implement multi-region deployment
- ⬜ Add machine learning for analytics
- ⬜ Setup disaster recovery

---

## Best Practices Summary

1. **Event Design:**
   - Keep events small and focused
   - Include timestamp and event ID
   - Use versioning for event schemas

2. **Error Handling:**
   - Always acknowledge messages after processing
   - Use dead-letter queues for failed messages
   - Implement exponential backoff for retries

3. **Monitoring:**
   - Track stream lengths and consumer lag
   - Monitor queue depths
   - Alert on consumer failures

4. **Performance:**
   - Use consumer groups for load balancing
   - Batch process messages when possible
   - Use Redis pipelining for multiple operations

5. **Security:**
   - Use Redis AUTH and TLS in production
   - Validate all event payloads
   - Implement rate limiting per service

---

## Additional Resources

- [Redis Streams Documentation](https://redis.io/docs/data-types/streams/)
- [BullMQ Documentation](https://docs.bullmq.io/)
- [Microservices Patterns by Chris Richardson](https://microservices.io/patterns/)
- [Event-Driven Architecture Best Practices](https://aws.amazon.com/event-driven-architecture/)

---

**Ready to implement? Start with Phase 1 and build incrementally!**
