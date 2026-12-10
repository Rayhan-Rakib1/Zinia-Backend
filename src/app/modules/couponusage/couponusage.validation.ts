import { z } from "zod";

/** Validation schema for creating Couponusage */
const createCouponusageSchema = z.object({
  body: z.object({
    coupon_id: z.string().min(1, "Coupon ID is required"),
    user_id: z.string().min(1, "User ID is required"),
    used_count: z.number().int().min(0).default(0),
  }),
});

export const couponusageValidation = {
  createCouponusageSchema,
};