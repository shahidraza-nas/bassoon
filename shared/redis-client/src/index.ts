import Redis from 'ioredis';

export class RedisClient {
  private static instance: Redis;
  private static pubClient: Redis;
  private static subClient: Redis;

  static getInstance(): Redis {
    if (!this.instance) {
      this.instance = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD || 'redis123',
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
        password: process.env.REDIS_PASSWORD || 'redis123',
      });
    }
    return this.pubClient;
  }

  static getSubClient(): Redis {
    if (!this.subClient) {
      this.subClient = new Redis({
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        password: process.env.REDIS_PASSWORD || 'redis123',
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
