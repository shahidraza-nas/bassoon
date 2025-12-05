import { Request, Response, NextFunction } from 'express';
import { PaginationInput, SortOrder } from '../operations';

/**
 * Pagination middleware to parse and validate pagination parameters
 */
export function paginationMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  try {
    /**
     * Parse pagination parameters from query string
     */
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const sortBy = (req.query.sortBy as string) || 'createdAt';
    const sortOrder =
      (req.query.sortOrder as SortOrder) || SortOrder.DESC;

    /**
     * Validate pagination parameters
     */
    if (page < 1) {
      res.status(400).json({
        success: false,
        message: 'Page number must be greater than 0',
      });
      return;
    }

    if (limit < 1 || limit > 100) {
      res.status(400).json({
        success: false,
        message: 'Limit must be between 1 and 100',
      });
      return;
    }

    if (sortOrder !== SortOrder.ASC && sortOrder !== SortOrder.DESC) {
      res.status(400).json({
        success: false,
        message: 'Sort order must be "asc" or "desc"',
      });
      return;
    }

    /**
     * Attach pagination to request
     */
    (req as any).pagination = {
      page,
      limit,
      sortBy,
      sortOrder,
    } as PaginationInput;

    next();
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Invalid pagination parameters',
    });
  }
}
