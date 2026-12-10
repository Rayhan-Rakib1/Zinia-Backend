import { Router } from "express";
import { couponControllers } from "./coupon.controller";
import validateRequest from "../../middlewares/validateRequest";
import { couponValidation } from "./coupon.validation";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Create a new Coupon */
router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(couponValidation.createCouponSchema),
  couponControllers.createCoupon
);

/** Get all Coupons (Admin only - sees all statuses) */
router.get("/admin/all", AuthorizeRequest(USERROLE.ADMIN), couponControllers.getAllCouponsAdmin);

/** Get active coupons for public display */
router.get("/active", couponControllers.getActiveCoupons);

/** Get all Coupons (Public - active only) */
router.get("/", couponControllers.getAllCoupons);

/** Validate and apply a coupon */
router.post(
  "/apply",
  validateRequest(couponValidation.applyCouponSchema),
  couponControllers.applyCoupon
);

/** Get a single Coupon by ID */
router.get("/:id", couponControllers.getSingleCoupon);

/** Toggle coupon featured status - Must be BEFORE /:id routes */
router.patch(
  "/:id/toggle-featured",
  AuthorizeRequest(USERROLE.ADMIN),
  couponControllers.toggleFeatured
);

/** Update a Coupon */
router.patch(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(couponValidation.updateCouponSchema),
  couponControllers.updateCoupon
);

/** Delete a Coupon */
router.delete("/:id", AuthorizeRequest(USERROLE.ADMIN), couponControllers.deleteCoupon);

export const couponRoutes = router;
