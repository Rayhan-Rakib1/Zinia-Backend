import { Router } from "express";
import { couponusageControllers } from "./couponusage.controller";
import validateRequest from "../../middlewares/validateRequest";
import { couponusageValidation } from "./couponusage.validation";

const router = Router();

/** Create a new Couponusage */
router.post(
  "/create-couponusage",
  validateRequest(couponusageValidation.createCouponusageSchema),
  couponusageControllers.createCouponusage
);

export const couponusageRoutes = router;