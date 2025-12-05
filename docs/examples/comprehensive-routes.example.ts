import { Router } from 'express';
import { OrderController } from '../controllers/order.controller';
import {
  authMiddleware,
  AuthType,
  UserRole,
} from '@shared/database/middleware/auth.middleware';
import { paginationMiddleware } from '@shared/database/middleware/pagination.middleware';
import {
  cacheMiddleware,
  generateCacheKey,
} from '@shared/database/middleware/cache.middleware';
import { CacheTTL } from '@shared/database';

const router = Router();
const orderController = new OrderController();

/**
 * Get all orders with pagination, caching, and authentication
 */
router.get(
  '/',
  authMiddleware(AuthType.JWT),
  paginationMiddleware,
  cacheMiddleware({
    ttl: CacheTTL.MEDIUM,
    keyGenerator: generateCacheKey,
  }),
  (req, res) => orderController.getAllOrders(req as any, res)
);

/**
 * Get single order by ID with caching
 */
router.get(
  '/:orderId',
  authMiddleware(AuthType.JWT),
  cacheMiddleware({
    ttl: CacheTTL.LONG,
    keyGenerator: (req) => `order:${req.params.orderId}`,
  }),
  (req, res) => orderController.getOrderById(req as any, res)
);

/**
 * Create new order (requires authentication)
 */
router.post(
  '/',
  authMiddleware(AuthType.JWT),
  (req, res) => orderController.createOrder(req as any, res)
);

/**
 * Update order (requires admin role)
 */
router.put(
  '/:orderId',
  authMiddleware(AuthType.JWT, { roles: [UserRole.ADMIN] }),
  (req, res) => orderController.updateOrder(req as any, res)
);

/**
 * Delete order (requires admin role)
 */
router.delete(
  '/:orderId',
  authMiddleware(AuthType.JWT, { roles: [UserRole.ADMIN] }),
  (req, res) => orderController.deleteOrder(req as any, res)
);

/**
 * Bulk update orders (requires admin role)
 */
router.post(
  '/bulk-update',
  authMiddleware(AuthType.JWT, { roles: [UserRole.ADMIN] }),
  (req, res) => orderController.bulkUpdateOrders(req as any, res)
);

/**
 * Get user's orders with pagination
 */
router.get(
  '/user/:userId',
  authMiddleware([AuthType.JWT, AuthType.OAUTH]),
  paginationMiddleware,
  (req, res) => orderController.getUserOrders(req as any, res)
);

export const orderRoutes = router;
