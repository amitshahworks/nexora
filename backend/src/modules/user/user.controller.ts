import { Request, Response } from "express";

import { UserService } from "./user.service";

export class UserController {
  private userService = new UserService();

  getUsers = async (
    req: Request,
    res: Response
  ) => {
    try {
      const users =
        await this.userService.getUsers(
          req.user.organizationId
        );

      return res.status(200).json({
        success: true,
        data: users,
      });
    } catch {
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
      });
    }
  };

  getCurrentUser = async (req: Request,res: Response) => {
        try {
            const user =
            await this.userService.getCurrentUser(
                req.user.userId
            );

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: "User not found",
                });
            }

            return res.status(200).json({
            success: true,
            data: user,
            });
        } catch {
            return res.status(500).json({
            success: false,
            message: "Internal Server Error",
            });
        }
    };
}