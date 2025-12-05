import { Router } from 'express';
import { OrderController } from '../controllers/order.controller';

const router = Router();
const orderController = new OrderController();

// Create order
router.post('/', (req, res) => orderController.createOrder(req, res));

// Get order by ID
router.get('/:orderId', (req, res) => orderController.getOrder(req, res));

// Get user orders
router.get('/user/:userId', (req, res) => orderController.getUserOrders(req, res));

// Cancel order
router.post('/:orderId/cancel', (req, res) => orderController.cancelOrder(req, res));

export const orderRoutes = router;
