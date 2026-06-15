import { Request, Response } from "express";
import { AuthService } from "./auth.service";

export class AuthController {
  private authService =
    new AuthService();

  register = async (
    req: Request,
    res: Response
  ) => {
    try {
      const result =
        await this.authService.register(
          req.body
        );

      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Internal Server Error";

      return res.status(400).json({
        success: false,
        message,
      });
    }
  };

  login = async (
    req: Request,
    res: Response
    ) => {
    try {
        const result =
        await this.authService.login(
            req.body
        );

        return res.status(200).json({
        success: true,
        data: result,
        });
    } catch (error) {
        const message =
        error instanceof Error
            ? error.message
            : "Internal Server Error";

        return res.status(400).json({
        success: false,
        message,
        });
        }
    };

    refreshToken = async (
  req: Request,
  res: Response
) => {
  try {
    const { refreshToken } = req.body;

    const result =
      await this.authService.refreshToken(
        refreshToken
      );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Internal Server Error";

    return res.status(401).json({
      success: false,
      message,
    });
  }
};
}