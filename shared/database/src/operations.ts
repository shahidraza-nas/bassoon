import { PrismaClient, Prisma } from '@prisma/client';
import { RedisClient } from '@shared/redis-client';
import { logger } from '../utils/logger';

/**
 * Sort order enum for database queries
 */
export enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

/**
 * Cache time-to-live constants in seconds
 */
export enum CacheTTL {
  SHORT = 60,
  MEDIUM = 300,
  LONG = 3600,
  DAY = 86400,
  WEEK = 604800,
}

/**
 * Cache configuration for database operations
 */
export type CacheConfig = {
  enabled: boolean;
  ttl: number;
  key: string;
  invalidate?: string[];
};

/**
 * Pagination input parameters
 */
export type PaginationInput = {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: SortOrder;
};

/**
 * Paginated response structure
 */
export type PaginatedResponse<T> = {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};

/**
 * Options for getting all records
 */
export type GetAllRecordsOptions = {
  model: string;
  page?: number;
  limit?: number;
  where?: Record<string, unknown>;
  orderBy?: Record<string, SortOrder>;
  include?: Record<string, boolean | object>;
  cache?: Partial<CacheConfig>;
};

/**
 * Options for getting a single record
 */
export type GetSingleRecordOptions = {
  model: string;
  where: Record<string, unknown>;
  include?: Record<string, boolean | object>;
  cache?: Partial<CacheConfig>;
};

/**
 * Options for creating a record
 */
export type CreateRecordOptions<T> = {
  model: string;
  data: T;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Options for updating a record
 */
export type UpdateRecordOptions<T> = {
  model: string;
  where: Record<string, unknown>;
  data: Partial<T>;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Options for deleting a record
 */
export type DeleteRecordOptions = {
  model: string;
  where: Record<string, unknown>;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Options for bulk create operations
 */
export type BulkCreateOptions<T> = {
  model: string;
  data: T[];
  skipDuplicates?: boolean;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Options for bulk update operations
 */
export type BulkUpdateOptions = {
  model: string;
  where: Record<string, unknown>;
  data: Record<string, unknown>;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Options for bulk delete operations
 */
export type BulkDeleteOptions = {
  model: string;
  where: Record<string, unknown>;
  cache?: {
    invalidate?: string[];
  };
};

/**
 * Database operations class providing common CRUD operations
 * with caching and pagination support
 */
export class DatabaseOperations {
  private static prisma: PrismaClient;
  private static redis = RedisClient.getInstance();

  /**
   * Initialize Prisma client
   */
  static initialize(prismaClient: PrismaClient): void {
    this.prisma = prismaClient;
  }

  /**
   * Get all records with pagination and optional caching
   */
  static async getAllRecords<T>(
    options: GetAllRecordsOptions
  ): Promise<PaginatedResponse<T>> {
    const {
      model,
      page = 1,
      limit = 10,
      where = {},
      orderBy = {},
      include = {},
      cache,
    } = options;

    const cacheKey = cache?.key || `${model}:all:${JSON.stringify({ page, limit, where, orderBy })}`;

    /**
     * Check cache if enabled
     */
    if (cache?.enabled) {
      const cached = await this.getFromCache<PaginatedResponse<T>>(cacheKey);
      if (cached) {
        logger.info('Cache hit for getAllRecords', { model, cacheKey });
        return cached;
      }
    }

    /**
     * Calculate pagination
     */
    const skip = (page - 1) * limit;

    /**
     * Get data and total count in parallel
     */
    const [data, total] = await Promise.all([
      (this.prisma[model as keyof PrismaClient] as any).findMany({
        where,
        orderBy,
        include,
        skip,
        take: limit,
      }),
      (this.prisma[model as keyof PrismaClient] as any).count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    const result: PaginatedResponse<T> = {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };

    /**
     * Cache result if enabled
     */
    if (cache?.enabled) {
      await this.setCache(cacheKey, result, cache.ttl || CacheTTL.MEDIUM);
    }

    return result;
  }

  /**
   * Get single record by criteria with optional caching
   */
  static async getSingleRecord<T>(
    options: GetSingleRecordOptions
  ): Promise<T | null> {
    const { model, where, include = {}, cache } = options;

    const cacheKey = cache?.key || `${model}:single:${JSON.stringify(where)}`;

    /**
     * Check cache if enabled
     */
    if (cache?.enabled) {
      const cached = await this.getFromCache<T>(cacheKey);
      if (cached) {
        logger.info('Cache hit for getSingleRecord', { model, cacheKey });
        return cached;
      }
    }

    /**
     * Fetch from database
     */
    const record = await (
      this.prisma[model as keyof PrismaClient] as any
    ).findUnique({
      where,
      include,
    });

    /**
     * Cache result if enabled and record exists
     */
    if (cache?.enabled && record) {
      await this.setCache(cacheKey, record, cache.ttl || CacheTTL.MEDIUM);
    }

    return record;
  }

  /**
   * Create a new record with cache invalidation
   */
  static async createRecord<T>(
    options: CreateRecordOptions<T>
  ): Promise<T> {
    const { model, data, cache } = options;

    /**
     * Create record
     */
    const record = await (
      this.prisma[model as keyof PrismaClient] as any
    ).create({
      data,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Record created', { model, recordId: (record as any).id });

    return record;
  }

  /**
   * Update a record with cache invalidation
   */
  static async updateRecord<T>(
    options: UpdateRecordOptions<T>
  ): Promise<T> {
    const { model, where, data, cache } = options;

    /**
     * Update record
     */
    const record = await (
      this.prisma[model as keyof PrismaClient] as any
    ).update({
      where,
      data,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Record updated', { model, where });

    return record;
  }

  /**
   * Delete a record with cache invalidation
   */
  static async deleteRecord(
    options: DeleteRecordOptions
  ): Promise<void> {
    const { model, where, cache } = options;

    /**
     * Delete record
     */
    await (this.prisma[model as keyof PrismaClient] as any).delete({
      where,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Record deleted', { model, where });
  }

  /**
   * Bulk create records with cache invalidation
   */
  static async bulkCreate<T>(
    options: BulkCreateOptions<T>
  ): Promise<number> {
    const { model, data, skipDuplicates = false, cache } = options;

    /**
     * Create multiple records
     */
    const result = await (
      this.prisma[model as keyof PrismaClient] as any
    ).createMany({
      data,
      skipDuplicates,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Bulk create completed', { model, count: result.count });

    return result.count;
  }

  /**
   * Bulk update records with cache invalidation
   */
  static async bulkUpdate(
    options: BulkUpdateOptions
  ): Promise<number> {
    const { model, where, data, cache } = options;

    /**
     * Update multiple records
     */
    const result = await (
      this.prisma[model as keyof PrismaClient] as any
    ).updateMany({
      where,
      data,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Bulk update completed', { model, count: result.count });

    return result.count;
  }

  /**
   * Bulk delete records with cache invalidation
   */
  static async bulkDelete(
    options: BulkDeleteOptions
  ): Promise<number> {
    const { model, where, cache } = options;

    /**
     * Delete multiple records
     */
    const result = await (
      this.prisma[model as keyof PrismaClient] as any
    ).deleteMany({
      where,
    });

    /**
     * Invalidate cache if specified
     */
    if (cache?.invalidate) {
      await this.invalidateCache(cache.invalidate);
    }

    logger.info('Bulk delete completed', { model, count: result.count });

    return result.count;
  }

  /**
   * Get data from cache
   */
  private static async getFromCache<T>(key: string): Promise<T | null> {
    try {
      const cached = await this.redis.get(key);
      if (cached) {
        return JSON.parse(cached);
      }
      return null;
    } catch (error) {
      logger.error('Cache get error', { error, key });
      return null;
    }
  }

  /**
   * Set data in cache
   */
  private static async setCache(
    key: string,
    value: unknown,
    ttl: number
  ): Promise<void> {
    try {
      await this.redis.setex(key, ttl, JSON.stringify(value));
    } catch (error) {
      logger.error('Cache set error', { error, key });
    }
  }

  /**
   * Invalidate cache keys with pattern matching
   */
  private static async invalidateCache(patterns: string[]): Promise<void> {
    try {
      for (const pattern of patterns) {
        /**
         * If pattern contains wildcard, find all matching keys
         */
        if (pattern.includes('*')) {
          const keys = await this.redis.keys(pattern);
          if (keys.length > 0) {
            await this.redis.del(...keys);
            logger.info('Cache invalidated', { pattern, count: keys.length });
          }
        } else {
          /**
           * Direct key deletion
           */
          await this.redis.del(pattern);
          logger.info('Cache invalidated', { key: pattern });
        }
      }
    } catch (error) {
      logger.error('Cache invalidation error', { error, patterns });
    }
  }

  /**
   * Clear all cache
   */
  static async clearAllCache(): Promise<void> {
    try {
      await this.redis.flushdb();
      logger.info('All cache cleared');
    } catch (error) {
      logger.error('Clear cache error', { error });
    }
  }
}
