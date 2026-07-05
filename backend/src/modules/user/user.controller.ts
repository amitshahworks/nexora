/**
 * Handles HTTP requests for user management.
 *
 * Controllers stay intentionally thin: request validation is handled by route
 * middleware, authorization is handled by auth/RBAC middleware, and business
 * rules are enforced inside UserService.
 */

import { Request, Response } from "express";

import { ApiResponse } from "../../utils/api-response";
import { asyncHandler } from "../../utils/async-handler";
import { UserService } from "./user.service";

export class UserController {
  private userService = new UserService();

  /**
   * Returns users visible to the authenticated user.
   *
   * The service applies tenant isolation and role-based filtering, so the
   * controller only forwards authenticated user context and query parameters.
   */
  getUsers = asyncHandler(async (req: Request, res: Response) => {
    const users = await this.userService.getUsers(
      req.user.organizationId,
      req.user.role,
      req.query
    );

    return ApiResponse.success(res, users);
  });

  /**
   * Returns the authenticated user's profile.
   *
   * Sensitive fields such as password and refresh token are excluded by the
   * service layer.
   */
  getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await this.userService.getCurrentUser(req.user.userId);

    return ApiResponse.success(res, user);
  });

  /**
   * Creates a new organization-level user.
   *
   * This endpoint is intended for Organization Admins. Super Admin user
   * creation for a specific organization should be handled through the
   * Organization Module where the target organization is explicit.
   */
  createUser = asyncHandler(async (req: Request, res: Response) => {
    const user = await this.userService.createUser(
      req.user.role,
      req.user.organizationId,
      req.body
    );

    return ApiResponse.success(res, user, 201);
  });

  /**
   * Updates a user's role.
   *
   * The service verifies tenant ownership, prevents self-role changes, and
   * enforces role assignment rules before updating the record.
   */


  updateUserRole = asyncHandler(
    async (
      req: Request<{ id: string }>,
      res: Response
    ) => {
      const user = await this.userService.updateUserRole(
        req.user.userId,
        req.user.role,
        req.params.id,
        req.user.organizationId,
        req.body
      );

      return ApiResponse.success(res, user);
    }
  );

  /**
        * Updates a user's active status.
        * 
        * The service verifies tenant ownership and prevents users from disabling
        * their own account.
        */

  updateUserStatus = asyncHandler(
    async (
      req: Request<{ id: string }>,
      res: Response
    ) => {
      const user = await this.userService.updateUserStatus(
        req.user.userId,
        req.user.role,
        req.params.id,
        req.user.organizationId,
        req.body
      );

      return ApiResponse.success(res, user);
    }
  );
}