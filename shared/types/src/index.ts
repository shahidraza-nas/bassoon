// Event Types
export enum OrderEventType {
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_CONFIRMED = 'ORDER_CONFIRMED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
  ORDER_COMPLETED = 'ORDER_COMPLETED',
}

export enum PaymentEventType {
  PAYMENT_INITIATED = 'PAYMENT_INITIATED',
  PAYMENT_PROCESSED = 'PAYMENT_PROCESSED',
  PAYMENT_FAILED = 'PAYMENT_FAILED',
  REFUND_PROCESSED = 'REFUND_PROCESSED',
}

export enum InventoryEventType {
  INVENTORY_RESERVED = 'INVENTORY_RESERVED',
  INVENTORY_UPDATED = 'INVENTORY_UPDATED',
  INVENTORY_RELEASED = 'INVENTORY_RELEASED',
  LOW_STOCK_ALERT = 'LOW_STOCK_ALERT',
}

// Event Interfaces
export interface BaseEvent {
  eventId: string;
  eventType: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface OrderEvent extends BaseEvent {
  eventType: OrderEventType;
  data: {
    orderId: string;
    userId: string;
    items: OrderItem[];
    totalAmount: number;
    status: OrderStatus;
    shippingAddress?: Address;
    paymentMethod?: string;
  };
}

export interface PaymentEvent extends BaseEvent {
  eventType: PaymentEventType;
  data: {
    paymentId: string;
    orderId: string;
    userId: string;
    amount: number;
    status: PaymentStatus;
    transactionId?: string;
    paymentMethod: string;
  };
}

export interface InventoryEvent extends BaseEvent {
  eventType: InventoryEventType;
  data: {
    productId: string;
    quantity: number;
    action: 'reserve' | 'deduct' | 'release' | 'add';
    orderId?: string;
  };
}

// Domain Models
export interface OrderItem {
  productId: string;
  quantity: number;
  price: number;
  name?: string;
}

export interface Address {
  street: string;
  city: string;
  state?: string;
  zipCode: string;
  country: string;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// User Types
export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
  SELLER = 'SELLER',
}

// JWT Payload
export interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}
