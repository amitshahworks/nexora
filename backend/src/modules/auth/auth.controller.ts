import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { asyncHandler } from "../../utils/async-handler";
import {ApiResponse} from "../../utils/api-response";

export class AuthController {
  private authService =
    new AuthService();

    //register
  register = asyncHandler(
    async (req: Request, res: Response) => {
      const result = await this.authService.register(req.body);
      return ApiResponse.success(res, result, 201);
    }
  );

  //login
  login = asyncHandler(
    async (req: Request, res: Response) => {
      const result = await this.authService.login(req.body);
      return ApiResponse.success(res, result);
    }
  );

  //refresh token
  refreshToken = asyncHandler(
    async (req: Request, res: Response) => {
      const { refreshToken } = req.body;

        const result =
          await this.authService.refreshToken(
            refreshToken
          );

        return ApiResponse.success(res, result);
      } 
    );

    //logout 
  logout = asyncHandler(
    async (req: Request, res: Response) => {
      const result = await this.authService.logout(req.user.userId);
      return ApiResponse.success(res, result);
      });
    
  
         
    
}