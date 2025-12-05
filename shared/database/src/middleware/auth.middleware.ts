import { Request, Response, NextFunction } from 'express';
import { AuthType, UserRole, LocalAuthStrategy } from '@shared/database';
import { logger } from '../utils/logger';

/**
 * Extended request with user information
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: UserRole;
  };
}

/**
 * Authentication middleware options
 */
type AuthMiddlewareOptions = {
  roles?: UserRole[];
  optional?: boolean;
};

/**
 * Create authentication middleware
 */
export function authMiddleware(
  type: AuthType | AuthType[],
  options: AuthMiddlewareOptions = {}
) {
  return async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const types = Array.isArray(type) ? type : [type];

      /**
       * Try each authentication type
       */
      for (const authType of types) {
        if (authType === AuthType.JWT) {
          const token = extractTokenFromHeader(req);

          if (!token) {
            if (options.optional) {
              return next();
            }
            res.status(401).json({
              success: false,
              message: 'Authentication token required',
            });
            return;
          }

          try {
            const authStrategy = new LocalAuthStrategy({
              jwtSecret: process.env.JWT_SECRET!,
            });

            const payload = authStrategy.verifyToken(token);

            /**
             * Check role-based access
             */
            if (options.roles && !options.roles.includes(payload.role)) {
              res.status(403).json({
                success: false,
                message: 'Insufficient permissions',
              });
              return;
            }

            /**
             * Attach user to request
             */
            req.user = {
              userId: payload.userId,
              email: payload.email,
              role: payload.role,
            };

            return next();
          } catch (error) {
            logger.error('JWT authentication failed', { error });

            if (options.optional) {
              return next();
            }

            res.status(401).json({
              success: false,
              message: 'Invalid or expired token',
            });
            return;
          }
        }

        /**
         * OAuth authentication
         */
        if (authType === AuthType.OAUTH) {
          /**
           * Implement OAuth token verification
           * This is a placeholder for actual implementation
           */
          const oauthToken = req.headers['x-oauth-token'] as string;

          if (!oauthToken) {
            if (options.optional) {
              return next();
            }
            res.status(401).json({
              success: false,
              message: 'OAuth token required',
            });
            return;
          }

          /**
           * Verify OAuth token and attach user
           */
          return next();
        }
      }

      /**
       * No valid authentication found
       */
      if (!options.optional) {
        res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Authentication middleware error', { error });
      res.status(500).json({
        success: false,
        message: 'Authentication error',
      });
    }
  };
}

/**
 * Extract JWT token from Authorization header
 */
function extractTokenFromHeader(req: Request): string | null {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Role-based access control middleware
 */
export function requireRole(...roles: UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required',
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
      });
      return;
    }

    next();
  };
}
