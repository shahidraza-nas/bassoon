import { Request, Response } from 'express';
import { OrderService } from '../services/order.service';
import { OrderEventProducer } from '../events/producers/order.producer';
import { logger } from '../utils/logger';
import { AppError } from '../middlewares/error.middleware';

export class OrderController {
  private orderService = new OrderService();
  private eventProducer = new OrderEventProducer();

  async createOrder(req: Request, res: Response): Promise<void> {
    try {
      const { userId, items, shippingAddress, paymentMethod } = req.body;

      // Validation
      if (!userId || !items || !items.length) {
        throw new AppError(400, 'Missing required fields');
      }

      logger.info(`📝 Creating order for user: ${userId}`);

      // Create order
      const order = await this.orderService.createOrder({
        userId,
        items,
        shippingAddress,
        paymentMethod,
      });

      // Publish OrderCreated event
      await this.eventProducer.publishOrderCreated({
        orderId: order.id,
        userId: order.userId,
        items: order.items,
        totalAmount: order.totalAmount,
        status: order.status,
        metadata: { shippingAddress, paymentMethod },
      });

      logger.info(`✅ Order created successfully`, { orderId: order.id });

      res.status(201).json({
        success: true,
        data: order,
        message: 'Order created successfully',
      });
    } catch (error: any) {
      logger.error(`❌ Failed to create order`, { error: error.message });
      
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to create order',
          error: error.message,
        });
      }
    }
  }

  async getOrder(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;
      const order = await this.orderService.getOrderById(orderId);

      if (!order) {
        throw new AppError(404, 'Order not found');
      }

      res.json({
        success: true,
        data: order,
      });
    } catch (error: any) {
      logger.error(`❌ Failed to get order`, { error: error.message });
      
      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Failed to get order',
        });
      }
    }
  }

  async getUserOrders(req: Request, res: Response): Promise<void> {
    try {
      const { userId } = req.params;
      const orders = await this.orderService.getUserOrders(userId);

      res.json({
        success: true,
        data: orders,
      });
    } catch (error: any) {
      logger.error(`❌ Failed to get user orders`, { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to get orders',
      });
    }
  }

  async cancelOrder(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;
      
      await this.orderService.cancelOrder(orderId);
      await this.eventProducer.publishOrderCancelled(orderId);

      res.json({
        success: true,
        message: 'Order cancelled successfully',
      });
    } catch (error: any) {
      logger.error(`❌ Failed to cancel order`, { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Failed to cancel order',
      });
    }
  }
}
