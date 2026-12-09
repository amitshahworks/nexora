import { Role } from "@prisma/client";
import { Router } from "express";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { authorize } from "../../middlewares/authorize.middleware";
import { validate } from "../../middlewares/validate.middleware";
import { requireSubscriptionFeature } from "../subscription/subscription.middleware";
import { AutomationController } from "./automation.controller";
import {
  createAutomationRuleSchema,
  updateAutomationRuleSchema,
} from "./automation.validation";

const router = Router();
const automationController = new AutomationController();

router.use(
  authMiddleware,
  authorize(Role.ADMIN, Role.COUNSELOR, Role.VIEWER)
);

router.get("/rules", automationController.getRules);
router.post(
  "/rules/defaults",
  authorize(Role.ADMIN),
  requireSubscriptionFeature("AUTOMATED_FOLLOWUPS"),
  automationController.seedDefaults
);
router.post(
  "/rules",
  authorize(Role.ADMIN),
  requireSubscriptionFeature("AUTOMATED_FOLLOWUPS"),
  validate(createAutomationRuleSchema),
  automationController.createRule
);
router.patch(
  "/rules/:id",
  authorize(Role.ADMIN),
  requireSubscriptionFeature("AUTOMATED_FOLLOWUPS"),
  validate(updateAutomationRuleSchema),
  automationController.updateRule
);
router.delete(
  "/rules/:id",
  authorize(Role.ADMIN),
  requireSubscriptionFeature("AUTOMATED_FOLLOWUPS"),
  automationController.deleteRule
);
router.get("/executions", automationController.getExecutions);

export default router;
