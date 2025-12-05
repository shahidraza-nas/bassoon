# Contributing Guidelines

## Table of Contents
1. [Getting Started](#getting-started)
2. [Development Workflow](#development-workflow)
3. [Code Standards](#code-standards)
4. [Project Structure](#project-structure)
5. [Database Operations](#database-operations)
6. [Authentication](#authentication)
7. [Testing](#testing)
8. [Pull Request Process](#pull-request-process)

---

## Getting Started

### Prerequisites
- Node.js 20+
- Docker Desktop
- pnpm 8+
- Git

### Initial Setup

```bash
# Fork the repository on GitHub
# Clone your fork
git clone https://github.com/YOUR_USERNAME/microservices-system.git
cd microservices-system

# Add upstream remote
git remote add upstream https://github.com/ORIGINAL_OWNER/microservices-system.git

# Install dependencies
pnpm install

# Build shared libraries
pnpm --filter @shared/redis-client build
pnpm --filter @shared/types build
pnpm --filter @shared/database build

# Start infrastructure
docker-compose up -d

# Copy environment files
cp services/orders-service/.env.example services/orders-service/.env

# Run database migrations
pnpm --filter orders-service prisma:migrate

# Start development server
pnpm dev
```

---

## Development Workflow

### Branch Naming Convention

```
feature/<feature-name>       # New features
bugfix/<bug-name>           # Bug fixes
hotfix/<issue-name>         # Critical fixes
refactor/<component-name>   # Code refactoring
docs/<doc-name>             # Documentation updates
```

### Example Workflow

```bash
# Create feature branch
git checkout -b feature/add-payment-gateway

# Make changes and commit
git add .
git commit -m "feat(payments): add Stripe payment gateway integration"

# Keep your branch updated
git fetch upstream
git rebase upstream/main

# Push to your fork
git push origin feature/add-payment-gateway

# Create Pull Request on GitHub
```

### Commit Message Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, semicolons, etc.)
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Adding tests
- `chore`: Maintenance tasks

**Examples:**

```bash
# Feature
git commit -m "feat(orders): implement order cancellation workflow"

# Bug fix
git commit -m "fix(inventory): resolve stock deduction race condition"

# Breaking change
git commit -m "feat(auth)!: migrate to OAuth 2.0

BREAKING CHANGE: JWT token format changed, requires token refresh"
```

---

## Code Standards

### TypeScript Guidelines

#### No Single-Line Comments

```typescript
/* ❌ Bad */
// This is a single-line comment

/* ✅ Good */
/**
 * This is a multi-line comment
 * that explains the code properly
 */
```

#### Use Enums Over Literals

```typescript
/* ❌ Bad */
const userRole = 'admin';
if (status === 'PENDING') { }

/* ✅ Good */
enum UserRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
  SELLER = 'SELLER',
}

enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
}

const userRole = UserRole.ADMIN;
if (status === OrderStatus.PENDING) { }
```

#### Use Types for Complex Structures

```typescript
/* ❌ Bad */
function createOrder(data: any) { }

/* ✅ Good */
type CreateOrderInput = {
  userId: string;
  items: OrderItem[];
  shippingAddress: Address;
  paymentMethod: PaymentMethod;
};

function createOrder(data: CreateOrderInput): Promise<Order> { }
```

#### Always Specify Return Types

```typescript
/* ❌ Bad */
async function getOrder(id: string) {
  return await db.order.findUnique({ where: { id } });
}

/* ✅ Good */
async function getOrder(id: string): Promise<Order | null> {
  return await db.order.findUnique({ where: { id } });
}
```

### File Naming

```
kebab-case.ts           # For files
PascalCase.ts           # For classes
camelCase               # For variables and functions
UPPER_SNAKE_CASE        # For constants
```

### Project Structure Per Service

```
services/orders-service/
├── src/
│   ├── config/
│   │   └── index.ts
│   ├── controllers/
│   │   └── order.controller.ts
│   ├── services/
│   │   └── order.service.ts
│   ├── repositories/
│   │   └── order.repository.ts
│   ├── database/
│   │   ├── operations.ts          # Common DB operations
│   │   └── cache.ts               # Cache layer
│   ├── events/
│   │   ├── producers/
│   │   └── consumers/
│   ├── routes/
│   │   └── order.routes.ts
│   ├── middlewares/
│   │   ├── auth.middleware.ts
│   │   ├── cache.middleware.ts
│   │   └── pagination.middleware.ts
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       └── logger.ts
```

---

## Database Operations

### Common Database Operations

All services should use standardized database operations from `@shared/database`:

```typescript
import { DatabaseOperations } from '@shared/database';

/**
 * Get all records with pagination and caching
 */
const orders = await DatabaseOperations.getAllRecords<Order>({
  model: 'order',
  page: 1,
  limit: 10,
  where: { userId: 'user_123' },
  orderBy: { createdAt: 'desc' },
  cache: {
    enabled: true,
    ttl: 300,
    key: 'orders:user:user_123',
  },
});

/**
 * Get single record with caching
 */
const order = await DatabaseOperations.getSingleRecord<Order>({
  model: 'order',
  where: { id: 'order_123' },
  cache: {
    enabled: true,
    ttl: 600,
    key: 'order:order_123',
  },
});

/**
 * Update record with cache invalidation
 */
const updated = await DatabaseOperations.updateRecord<Order>({
  model: 'order',
  where: { id: 'order_123' },
  data: { status: OrderStatus.CONFIRMED },
  cache: {
    invalidate: ['order:order_123', 'orders:user:*'],
  },
});

/**
 * Delete record with cache invalidation
 */
await DatabaseOperations.deleteRecord({
  model: 'order',
  where: { id: 'order_123' },
  cache: {
    invalidate: ['order:order_123', 'orders:user:*'],
  },
});

/**
 * Bulk operations
 */
await DatabaseOperations.bulkCreate<Order>({
  model: 'order',
  data: ordersArray,
  cache: {
    invalidate: ['orders:*'],
  },
});
```

### Pagination Standard

```typescript
type PaginationInput = {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: SortOrder;
};

enum SortOrder {
  ASC = 'asc',
  DESC = 'desc',
}

type PaginatedResponse<T> = {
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
```

### Cache Strategy

```typescript
type CacheConfig = {
  enabled: boolean;
  ttl: number;
  key: string;
  invalidate?: string[];
};

enum CacheTTL {
  SHORT = 60,
  MEDIUM = 300,
  LONG = 3600,
  DAY = 86400,
}
```

---

## Authentication

### Supported Authentication Methods

#### Local Authentication (JWT)

```typescript
import { LocalAuthStrategy } from '@shared/auth';

const authService = new LocalAuthStrategy({
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: '7d',
  refreshTokenExpiry: '30d',
});

/**
 * Register user
 */
const result = await authService.register({
  email: 'user@example.com',
  password: 'SecurePass123!',
  name: 'John Doe',
});

/**
 * Login user
 */
const tokens = await authService.login({
  email: 'user@example.com',
  password: 'SecurePass123!',
});

/**
 * Refresh token
 */
const newTokens = await authService.refreshToken(tokens.refreshToken);
```

#### OAuth 2.0 Authentication

```typescript
import { OAuthStrategy, OAuthProvider } from '@shared/auth';

const googleAuth = new OAuthStrategy({
  provider: OAuthProvider.GOOGLE,
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackUrl: process.env.GOOGLE_CALLBACK_URL,
});

/**
 * Generate OAuth URL
 */
const authUrl = googleAuth.getAuthorizationUrl();

/**
 * Handle OAuth callback
 */
const user = await googleAuth.handleCallback(code);
```

#### Supported OAuth Providers

```typescript
enum OAuthProvider {
  GOOGLE = 'google',
  GITHUB = 'github',
  FACEBOOK = 'facebook',
  MICROSOFT = 'microsoft',
}
```

### Authentication Middleware

```typescript
import { authMiddleware, AuthType } from '@shared/auth';

/**
 * Protect route with JWT
 */
router.get('/orders', authMiddleware(AuthType.JWT), getOrders);

/**
 * Protect route with OAuth
 */
router.get('/profile', authMiddleware(AuthType.OAUTH), getProfile);

/**
 * Allow multiple auth types
 */
router.get('/data', authMiddleware([AuthType.JWT, AuthType.OAUTH]), getData);

/**
 * Require specific roles
 */
router.delete(
  '/orders/:id',
  authMiddleware(AuthType.JWT, { roles: [UserRole.ADMIN] }),
  deleteOrder
);
```

---

## Testing

### Test Structure

```
tests/
├── unit/
│   ├── services/
│   ├── repositories/
│   └── utils/
├── integration/
│   ├── api/
│   └── events/
└── e2e/
    └── flows/
```

### Writing Tests

```typescript
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

describe('OrderService', () => {
  let orderService: OrderService;

  beforeEach(() => {
    orderService = new OrderService();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createOrder', () => {
    it('should create order successfully', async () => {
      const input = mockOrderInput();
      const result = await orderService.createOrder(input);

      expect(result.status).toBe(OrderStatus.PENDING);
      expect(result.totalAmount).toBeGreaterThan(0);
    });

    it('should throw error when items are empty', async () => {
      const input = { ...mockOrderInput(), items: [] };

      await expect(orderService.createOrder(input)).rejects.toThrow(
        'Order must contain at least one item'
      );
    });
  });
});
```

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests for specific service
pnpm --filter orders-service test

# Run tests in watch mode
pnpm --filter orders-service test:watch

# Run tests with coverage
pnpm test:coverage
```

---

## Pull Request Process

### Before Submitting PR

```bash
# Update from upstream
git fetch upstream
git rebase upstream/main

# Run linting
pnpm lint

# Fix linting issues
pnpm lint:fix

# Run tests
pnpm test

# Build project
pnpm build
```

### PR Template

When creating a PR, include:

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing completed

## Checklist
- [ ] Code follows style guidelines
- [ ] Multi-line comments used
- [ ] Enums used instead of literals
- [ ] Types specified for all functions
- [ ] Tests passing
- [ ] Documentation updated

## Related Issues
Closes #123
```

### Review Process

1. Automated checks must pass (CI/CD)
2. Code review by at least 1 maintainer
3. All comments addressed
4. No merge conflicts
5. Approved by maintainer

### After PR Merge

```bash
# Update your local main
git checkout main
git pull upstream main

# Delete feature branch
git branch -d feature/add-payment-gateway
git push origin --delete feature/add-payment-gateway
```

---

## Code Review Guidelines

### What Reviewers Look For

1. **Code Quality**
   - Multi-line comments used
   - Enums instead of literals
   - Proper type definitions
   - No `any` types

2. **Architecture**
   - Follows service structure
   - Uses common database operations
   - Proper error handling
   - Cache implementation

3. **Testing**
   - Adequate test coverage
   - Edge cases covered
   - Tests are meaningful

4. **Documentation**
   - README updated if needed
   - API docs updated
   - Comments explain why, not what

### Giving Feedback

```markdown
<!-- Use constructive feedback -->

**Suggestion:** Consider using enum here instead of string literal
```typescript
// Current
const status = 'pending';

// Suggested
const status = OrderStatus.PENDING;
```

**Question:** Should we add caching for this operation?

**Nit:** Minor formatting issue - missing space
```

---

## Getting Help

- **Documentation**: Check `/docs` folder
- **Issues**: Open GitHub issue with `question` label
- **Discussions**: Use GitHub Discussions
- **Discord**: Join our Discord server (link in README)

---

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
