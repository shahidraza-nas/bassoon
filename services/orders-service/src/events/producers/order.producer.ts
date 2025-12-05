import { RedisClient } from '@shared/redis-client';
import { OrderEventType } from '@shared/types';
import { logger } from '../../utils/logger';

interface OrderEventData {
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
}

export class OrderEventProducer {
  private redis = RedisClient.getInstance();
  private streamName = 'orders:events';

  async publishOrderCreated(orderData: OrderEventData): Promise<string> {
    try {
      const event = {
        eventId: `order-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        eventType: OrderEventType.ORDER_CREATED,
        timestamp: new Date().toISOString(),
        data: orderData,
      };

      const messageId = await this.redis.xadd(
        this.streamName,
        '*',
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
    const event = {
      eventId: `order-confirmed-${Date.now()}`,
      eventType: OrderEventType.ORDER_CONFIRMED,
      timestamp: new Date().toISOString(),
      data: { orderId, userId },
    };

    const messageId = await this.redis.xadd(
      this.streamName,
      '*',
      'eventType', event.eventType,
      'eventId', event.eventId,
      'timestamp', event.timestamp,
      'payload', JSON.stringify(event.data)
    );

    logger.info(`📤 Order confirmed event published`, { messageId, orderId });
    return messageId;
  }

  async publishOrderCancelled(orderId: string): Promise<string> {
    const event = {
      eventId: `order-cancelled-${Date.now()}`,
      eventType: OrderEventType.ORDER_CANCELLED,
      timestamp: new Date().toISOString(),
      data: { orderId },
    };

    const messageId = await this.redis.xadd(
      this.streamName,
      '*',
      'eventType', event.eventType,
      'eventId', event.eventId,
      'timestamp', event.timestamp,
      'payload', JSON.stringify(event.data)
    );

    logger.info(`📤 Order cancelled event published`, { messageId, orderId });
    return messageId;
  }
}
