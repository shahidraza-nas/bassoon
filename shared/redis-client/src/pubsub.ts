import { RedisClient } from './index';

export class RedisPubSub {
  private publisher = RedisClient.getPubClient();
  private subscriber = RedisClient.getSubClient();
  private handlers: Map<string, Set<(message: any) => void>> = new Map();

  async publish(channel: string, message: any): Promise<number> {
    try {
      const payload = JSON.stringify(message);
      const subscribersCount = await this.publisher.publish(channel, payload);
      
      console.log(`📢 Published to channel: ${channel}`, {
        subscribersCount,
        messagePreview: payload.substring(0, 100),
      });

      return subscribersCount;
    } catch (error) {
      console.error(`❌ Failed to publish to ${channel}`, { error });
      throw error;
    }
  }

  async subscribe(channel: string, handler: (message: any) => void): Promise<void> {
    if (!this.handlers.has(channel)) {
      this.handlers.set(channel, new Set());
      
      await this.subscriber.subscribe(channel, (err) => {
        if (err) {
          console.error(`❌ Failed to subscribe to ${channel}`, { error: err });
        } else {
          console.log(`✅ Subscribed to channel: ${channel}`);
        }
      });
    }

    this.handlers.get(channel)!.add(handler);

    this.subscriber.on('message', (ch, message) => {
      if (ch === channel) {
        try {
          const parsedMessage = JSON.parse(message);
          const channelHandlers = this.handlers.get(ch);
          
          if (channelHandlers) {
            channelHandlers.forEach((h) => h(parsedMessage));
          }
        } catch (error) {
          console.error(`❌ Error parsing message from ${ch}`, { error });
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
        console.log(`🔕 Unsubscribed from channel: ${channel}`);
      }
    } else {
      await this.subscriber.unsubscribe(channel);
      this.handlers.delete(channel);
      console.log(`🔕 Unsubscribed from channel: ${channel}`);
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
          console.error(`❌ Error parsing pmessage from ${channel}`, { error });
        }
      }
    });

    console.log(`✅ Subscribed to pattern: ${pattern}`);
  }
}
