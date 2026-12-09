import { Role } from "@prisma/client";
import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { subscriptionController } from "./subscription.controller";

const router = Router();

// Public pricing catalog & Razorpay webhook
router.get("/plans", subscriptionController.getPublicPlans);
router.post("/webhooks/razorpay", subscriptionController.razorpayWebhook);

// Authenticated organization routes
router.get(
  "/current",
  authMiddleware,
  authorize(Role.ADMIN, Role.COUNSELOR, Role.VIEWER),
  subscriptionController.getCurrentSubscription
);

router.get(
  "/notifications",
  authMiddleware,
  authorize(Role.ADMIN, Role.COUNSELOR, Role.VIEWER),
  subscriptionController.getNotifications
);

// Billing management is restricted strictly to Organization ADMIN
router.post(
  "/checkout/order",
  authMiddleware,
  authorize(Role.ADMIN),
  subscriptionController.createCheckoutOrder
);

router.post(
  "/checkout/verify",
  authMiddleware,
  authorize(Role.ADMIN),
  subscriptionController.verifyCheckoutPayment
);

router.post(
  "/cancel",
  authMiddleware,
  authorize(Role.ADMIN),
  subscriptionController.cancelSubscription
);

router.get(
  "/payments",
  authMiddleware,
  authorize(Role.ADMIN),
  subscriptionController.getPaymentHistory
);

export default router;
