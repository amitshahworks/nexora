/**
 * Wraps async Express route handlers and forwards errors to the global
 * error middleware.
 *
 * This keeps controllers clean by removing repetitive try/catch blocks while
 * preserving Express request typing for params, body, query, and response data.
 */

import {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";

/**
 * Converts an async controller function into a standard Express handler.
 *
 * Any rejected promise is passed to `next`, allowing AppError and unexpected
 * errors to be handled consistently by the global error middleware.
 */
export const asyncHandler =
  <
    P = any,
    ResBody = any,
    ReqBody = any,
    ReqQuery = any
  >(
    fn: (
      req: Request<P, ResBody, ReqBody, ReqQuery>,
      res: Response<ResBody>,
      next: NextFunction
    ) => Promise<any>
  ): RequestHandler<P, ResBody, ReqBody, ReqQuery> =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };