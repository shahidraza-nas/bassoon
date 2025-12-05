import { Request, Response, NextFunction } from 'express';
import { RedisClient } from '@shared/redis-client';
import { logger } from '../utils/logger';

/**
 * Cache middleware options
 */
type CacheMiddlewareOptions = {
  ttl: number;
  keyGenerator?: (req: Request) => string;
  skip?: (req: Request) => boolean;
};

/**
 * Redis cache middleware for API responses
 */
export function cacheMiddleware(options: CacheMiddlewareOptions) {
  const redis = RedisClient.getInstance();

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    /**
     * Skip caching if condition is met
     */
    if (options.skip && options.skip(req)) {
      return next();
    }

    /**
     * Only cache GET requests
     */
    if (req.method !== 'GET') {
      return next();
    }

    /**
     * Generate cache key
     */
    const cacheKey = options.keyGenerator
      ? options.keyGenerator(req)
      : `api:${req.originalUrl}`;

    try {
      /**
       * Check if cached response exists
       */
      const cached = await redis.get(cacheKey);

      if (cached) {
        logger.info('Cache hit', { cacheKey });

        const parsedData = JSON.parse(cached);
        res.json(parsedData);
        return;
      }

      /**
       * Store original res.json function
       */
      const originalJson = res.json.bind(res);

      /**
       * Override res.json to cache the response
       */
      res.json = function (data: any): Response {
        /**
         * Cache the response
         */
        redis
          .setex(cacheKey, options.ttl, JSON.stringify(data))
          .catch((error) => {
            logger.error('Cache set error', { error, cacheKey });
          });

        /**
         * Call original json function
         */
        return originalJson(data);
      };

      next();
    } catch (error) {
      logger.error('Cache middleware error', { error, cacheKey });
      next();
    }
  };
}

/**
 * Generate cache key based on request parameters
 */
export function generateCacheKey(req: Request): string {
  const { path, query, params } = req;
  const userId = (req as any).user?.userId || 'anonymous';

  return `api:${path}:${userId}:${JSON.stringify({ query, params })}`;
}
