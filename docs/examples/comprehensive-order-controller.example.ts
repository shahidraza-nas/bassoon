import { Request, Response } from 'express';
import { DatabaseOperations, CacheTTL, SortOrder } from '@shared/database';
import { AuthenticatedRequest } from '@shared/database/middleware/auth.middleware';
import { OrderStatus } from '@shared/types';
import { logger } from '../utils/logger';

/**
 * Order controller with comprehensive database operations
 */
export class OrderController {
    /**
     * Get all orders with pagination and caching
     */
    async getAllOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { page, limit, sortBy, sortOrder } = (req as any).pagination;
            const { status, userId } = req.query;

            /**
             * Build where clause
             */
            const where: Record<string, unknown> = {};

            if (status) {
                where.status = status as OrderStatus;
            }

            if (userId) {
                where.userId = userId as string;
            }

            /**
             * Get orders with pagination and caching
             */
            const result = await DatabaseOperations.getAllRecords({
                model: 'order',
                page,
                limit,
                where,
                orderBy: { [sortBy]: sortOrder },
                include: {
                    items: true,
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                        },
                    },
                },
                cache: {
                    enabled: true,
                    ttl: CacheTTL.MEDIUM,
                    key: `orders:list:${JSON.stringify({ page, limit, where })}`,
                },
            });

            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            logger.error('Get all orders failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve orders',
            });
        }
    }

    /**
     * Get single order by ID with caching
     */
    async getOrderById(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { orderId } = req.params;

            const order = await DatabaseOperations.getSingleRecord({
                model: 'order',
                where: { id: orderId },
                include: {
                    items: true,
                    user: true,
                },
                cache: {
                    enabled: true,
                    ttl: CacheTTL.LONG,
                    key: `order:${orderId}`,
                },
            });

            if (!order) {
                res.status(404).json({
                    success: false,
                    message: 'Order not found',
                });
                return;
            }

            res.json({
                success: true,
                data: order,
            });
        } catch (error) {
            logger.error('Get order by ID failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve order',
            });
        }
    }

    /**
     * Create new order with cache invalidation
     */
    async createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { items, shippingAddress, paymentMethod } = req.body;
            const userId = req.user!.userId;

            /**
             * Calculate total amount
             */
            const totalAmount = items.reduce(
                (sum: number, item: any) => sum + item.price * item.quantity,
                0
            );

            /**
             * Create order
             */
            const order = await DatabaseOperations.createRecord({
                model: 'order',
                data: {
                    userId,
                    items: {
                        create: items,
                    },
                    totalAmount,
                    status: OrderStatus.PENDING,
                    shippingAddress,
                    paymentMethod,
                },
                cache: {
                    invalidate: [
                        `orders:list:*`,
                        `orders:user:${userId}:*`,
                    ],
                },
            });

            logger.info('Order created', { orderId: order.id, userId });

            res.status(201).json({
                success: true,
                data: order,
                message: 'Order created successfully',
            });
        } catch (error) {
            logger.error('Create order failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to create order',
            });
        }
    }

    /**
     * Update order with cache invalidation
     */
    async updateOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { orderId } = req.params;
            const updateData = req.body;

            const order = await DatabaseOperations.updateRecord({
                model: 'order',
                where: { id: orderId },
                data: updateData,
                cache: {
                    invalidate: [
                        `order:${orderId}`,
                        `orders:list:*`,
                    ],
                },
            });

            logger.info('Order updated', { orderId });

            res.json({
                success: true,
                data: order,
                message: 'Order updated successfully',
            });
        } catch (error) {
            logger.error('Update order failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to update order',
            });
        }
    }

    /**
     * Delete order with cache invalidation
     */
    async deleteOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const { orderId } = req.params;

            await DatabaseOperations.deleteRecord({
                model: 'order',
                where: { id: orderId },
                cache: {
                    invalidate: [
                        `order:${orderId}`,
                        `orders:list:*`,
                    ],
                },
            });

            logger.info('Order deleted', { orderId });

            res.json({
                success: true,
                message: 'Order deleted successfully',
            });
        } catch (error) {
            logger.error('Delete order failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to delete order',
            });
        }
    }

    /**
     * Bulk update orders
     */
    async bulkUpdateOrders(
        req: AuthenticatedRequest,
        res: Response
    ): Promise<void> {
        try {
            const { orderIds, status } = req.body;

            const count = await DatabaseOperations.bulkUpdate({
                model: 'order',
                where: {
                    id: {
                        in: orderIds,
                    },
                },
                data: { status },
                cache: {
                    invalidate: ['orders:*'],
                },
            });

            logger.info('Bulk update completed', { count });

            res.json({
                success: true,
                data: { count },
                message: `${count} orders updated successfully`,
            });
        } catch (error) {
            logger.error('Bulk update failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to update orders',
            });
        }
    }

    /**
     * Get user's order history with pagination
     */
    async getUserOrders(
        req: AuthenticatedRequest,
        res: Response
    ): Promise<void> {
        try {
            const { userId } = req.params;
            const { page, limit } = (req as any).pagination;

            const result = await DatabaseOperations.getAllRecords({
                model: 'order',
                page,
                limit,
                where: { userId },
                orderBy: { createdAt: SortOrder.DESC },
                include: {
                    items: true,
                },
                cache: {
                    enabled: true,
                    ttl: CacheTTL.SHORT,
                    key: `orders:user:${userId}:${page}:${limit}`,
                },
            });

            res.json({
                success: true,
                ...result,
            });
        } catch (error) {
            logger.error('Get user orders failed', { error });
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve orders',
            });
        }
    }
}
