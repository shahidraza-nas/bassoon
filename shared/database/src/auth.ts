import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { logger } from '../utils/logger';

/**
 * Authentication types supported by the system
 */
export enum AuthType {
  JWT = 'jwt',
  OAUTH = 'oauth',
}

/**
 * OAuth providers supported
 */
export enum OAuthProvider {
  GOOGLE = 'google',
  GITHUB = 'github',
  FACEBOOK = 'facebook',
  MICROSOFT = 'microsoft',
}

/**
 * User roles for authorization
 */
export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
  SELLER = 'SELLER',
  MODERATOR = 'MODERATOR',
}

/**
 * JWT token payload structure
 */
export type JWTPayload = {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
};

/**
 * Authentication tokens response
 */
export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

/**
 * Local authentication credentials
 */
export type LocalAuthCredentials = {
  email: string;
  password: string;
};

/**
 * User registration data
 */
export type RegisterUserInput = {
  email: string;
  password: string;
  name: string;
  role?: UserRole;
};

/**
 * OAuth user profile
 */
export type OAuthUserProfile = {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  provider: OAuthProvider;
};

/**
 * Local authentication strategy using JWT
 */
export class LocalAuthStrategy {
  private jwtSecret: string;
  private jwtExpiresIn: string;
  private refreshTokenExpiry: string;

  constructor(config: {
    jwtSecret: string;
    jwtExpiresIn?: string;
    refreshTokenExpiry?: string;
  }) {
    this.jwtSecret = config.jwtSecret;
    this.jwtExpiresIn = config.jwtExpiresIn || '7d';
    this.refreshTokenExpiry = config.refreshTokenExpiry || '30d';
  }

  /**
   * Hash password using bcrypt
   */
  async hashPassword(password: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  }

  /**
   * Compare password with hashed password
   */
  async comparePassword(
    password: string,
    hashedPassword: string
  ): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  /**
   * Generate JWT access and refresh tokens
   */
  generateTokens(payload: JWTPayload): AuthTokens {
    const accessToken = jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
    });

    const refreshToken = jwt.sign(
      { userId: payload.userId },
      this.jwtSecret,
      {
        expiresIn: this.refreshTokenExpiry,
      }
    );

    /**
     * Calculate expiration time in seconds
     */
    const decoded = jwt.decode(accessToken) as JWTPayload;
    const expiresIn = decoded.exp! - decoded.iat!;

    return {
      accessToken,
      refreshToken,
      expiresIn,
    };
  }

  /**
   * Verify JWT token
   */
  verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.jwtSecret) as JWTPayload;
    } catch (error) {
      logger.error('Token verification failed', { error });
      throw new Error('Invalid or expired token');
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<AuthTokens> {
    try {
      const decoded = jwt.verify(refreshToken, this.jwtSecret) as {
        userId: string;
      };

      /**
       * Here you would fetch user details from database
       * For now, we'll assume you have the user data
       */
      const payload: JWTPayload = {
        userId: decoded.userId,
        email: '',
        role: UserRole.USER,
      };

      return this.generateTokens(payload);
    } catch (error) {
      logger.error('Token refresh failed', { error });
      throw new Error('Invalid refresh token');
    }
  }
}

/**
 * OAuth authentication strategy
 */
export class OAuthStrategy {
  private provider: OAuthProvider;
  private clientId: string;
  private clientSecret: string;
  private callbackUrl: string;

  constructor(config: {
    provider: OAuthProvider;
    clientId: string;
    clientSecret: string;
    callbackUrl: string;
  }) {
    this.provider = config.provider;
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.callbackUrl = config.callbackUrl;
  }

  /**
   * Get OAuth authorization URL
   */
  getAuthorizationUrl(): string {
    const baseUrls: Record<OAuthProvider, string> = {
      [OAuthProvider.GOOGLE]: 'https://accounts.google.com/o/oauth2/v2/auth',
      [OAuthProvider.GITHUB]: 'https://github.com/login/oauth/authorize',
      [OAuthProvider.FACEBOOK]: 'https://www.facebook.com/v12.0/dialog/oauth',
      [OAuthProvider.MICROSOFT]:
        'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    };

    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.callbackUrl,
      response_type: 'code',
      scope: this.getScopes(),
    });

    return `${baseUrls[this.provider]}?${params.toString()}`;
  }

  /**
   * Get OAuth scopes based on provider
   */
  private getScopes(): string {
    const scopes: Record<OAuthProvider, string> = {
      [OAuthProvider.GOOGLE]:
        'openid profile email',
      [OAuthProvider.GITHUB]: 'user:email',
      [OAuthProvider.FACEBOOK]: 'email public_profile',
      [OAuthProvider.MICROSOFT]: 'openid profile email',
    };

    return scopes[this.provider];
  }

  /**
   * Handle OAuth callback and get user profile
   * This is a placeholder - implement actual OAuth flow
   */
  async handleCallback(code: string): Promise<OAuthUserProfile> {
    /**
     * Implementation would include:
     * 1. Exchange code for access token
     * 2. Fetch user profile from provider
     * 3. Return standardized user profile
     */
    logger.info('OAuth callback handled', { provider: this.provider });

    /**
     * Placeholder return
     */
    return {
      id: '',
      email: '',
      name: '',
      provider: this.provider,
    };
  }
}

/**
 * Multi-strategy authentication manager
 */
export class AuthenticationManager {
  private localStrategy?: LocalAuthStrategy;
  private oauthStrategies: Map<OAuthProvider, OAuthStrategy> = new Map();

  /**
   * Register local authentication strategy
   */
  useLocalAuth(config: {
    jwtSecret: string;
    jwtExpiresIn?: string;
    refreshTokenExpiry?: string;
  }): void {
    this.localStrategy = new LocalAuthStrategy(config);
  }

  /**
   * Register OAuth strategy
   */
  useOAuth(config: {
    provider: OAuthProvider;
    clientId: string;
    clientSecret: string;
    callbackUrl: string;
  }): void {
    const strategy = new OAuthStrategy(config);
    this.oauthStrategies.set(config.provider, strategy);
  }

  /**
   * Get local authentication strategy
   */
  getLocalStrategy(): LocalAuthStrategy {
    if (!this.localStrategy) {
      throw new Error('Local authentication strategy not configured');
    }
    return this.localStrategy;
  }

  /**
   * Get OAuth strategy for provider
   */
  getOAuthStrategy(provider: OAuthProvider): OAuthStrategy {
    const strategy = this.oauthStrategies.get(provider);
    if (!strategy) {
      throw new Error(`OAuth strategy not configured for ${provider}`);
    }
    return strategy;
  }
}
