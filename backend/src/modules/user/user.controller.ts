import { Request, Response } from "express";
import { ApiResponse } from "../../utils/api-response";
import { UserService } from "./user.service";
import { asyncHandler } from "../../utils/async-handler";

export class UserController {
  private userService = new UserService();

  getUsers = asyncHandler(
    async (req: Request, res: Response) => {
      const users =
      await this.userService.getUsers(
        req.user.organizationId,
        req.user.role,
        req.query
      );
      return ApiResponse.success(res, users);
    }
  );

  getCurrentUser = asyncHandler(
    async (req, res) => {
      const user =
        await this.userService.getCurrentUser(
          req.user.userId
        );

      return ApiResponse.success(res, user);
      });
    

  // Create a new user
  createUser = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const user =
        await this.userService.createUser(
          req.user.role,
          req.user.organizationId,
          req.body
        );

      return ApiResponse.success(
        res,
        user,
        201
      );
    }
  );

  // Update user role
  updateUserRole = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const user =
        await this.userService.updateUserRole(
          req.user.userId,
          req.user.role,
          req.params.id as string,
          req.user.organizationId,
          req.body
        );

      return ApiResponse.success(
        res,
        user
      );
    }
  );

  // Update user status
  updateUserStatus = asyncHandler(
    async (
      req: Request,
      res: Response
    ) => {

      const user =
        await this.userService.updateUserStatus(
          req.user.userId,
          req.user.role,
          req.params.id as string,
          req.user.organizationId,
          req.body
        );

      return ApiResponse.success(
        res,
        user
      );
    }
  );

}