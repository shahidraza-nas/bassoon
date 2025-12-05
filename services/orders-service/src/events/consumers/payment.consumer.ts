import { RedisClient } from '@shared/redis-client';
import { PaymentEventType } from '@shared/types';
import { logger } from '../../utils/logger';

export class OrderEventConsumer {
  private redis = RedisClient.getInstance();
  private streamName = 'payments:events';
  private groupName = 'orders-service-group';
  private consumerName = `orders-consumer-${process.env.HOSTNAME || 'local'}`;
  private isRunning = false;

  async start(): Promise<void> {
    try {
      await this.redis.xgroup(
        'CREATE',
        this.streamName,
        this.groupName,
        '0',
        'MKSTREAM'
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
        const messages = await this.redis.xreadgroup(
          'GROUP',
          this.groupName,
          this.consumerName,
          'BLOCK',
          5000,
          'COUNT',
          10,
          'STREAMS',
          this.streamName,
          '>'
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
        await this.sleep(5000);
      }
    }
  }

  private async processMessage(messageId: string, fields: string[]): Promise<void> {
    try {
      const message: Record<string, string> = {};
      for (let i = 0; i < fields.length; i += 2) {
        message[fields[i]] = fields[i + 1];
      }

      const eventType = message.eventType;
      const payload = JSON.parse(message.payload);

      logger.info(`📥 Processing payment event`, {
        messageId,
        eventType,
        orderId: payload.orderId,
      });

      switch (eventType) {
        case PaymentEventType.PAYMENT_PROCESSED:
          await this.handlePaymentProcessed(payload);
          break;
        case PaymentEventType.PAYMENT_FAILED:
          await this.handlePaymentFailed(payload);
          break;
        default:
          logger.warn(`⚠️ Unknown event type: ${eventType}`);
      }

      await this.redis.xack(this.streamName, this.groupName, messageId);
      logger.info(`✅ Message acknowledged`, { messageId });
    } catch (error) {
      logger.error('❌ Error processing message', { messageId, error });
    }
  }

  private async handlePaymentProcessed(payload: any): Promise<void> {
    logger.info(`💳 Payment processed for order: ${payload.orderId}`);
    // TODO: Update order status to CONFIRMED
  }

  private async handlePaymentFailed(payload: any): Promise<void> {
    logger.info(`❌ Payment failed for order: ${payload.orderId}`);
    // TODO: Update order status to PAYMENT_FAILED
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    logger.info('🛑 Stopping consumer...');
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
