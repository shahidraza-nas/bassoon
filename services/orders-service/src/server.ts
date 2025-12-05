import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { orderRoutes } from './routes/order.routes';
import { errorMiddleware } from './middlewares/error.middleware';
import { OrderEventConsumer } from './events/consumers/payment.consumer';
import { logger } from './utils/logger';

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'orders-service' });
});

// Routes
app.use('/api/orders', orderRoutes);

// Error handling
app.use(errorMiddleware);

// Start event consumers
let consumer: OrderEventConsumer;

async function startServer() {
  try {
    // Start Redis Stream consumer
    consumer = new OrderEventConsumer();
    await consumer.start();

    app.listen(PORT, () => {
      logger.info(`🚀 Orders Service running on port ${PORT}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await consumer?.stop();
  process.exit(0);
});

startServer();
