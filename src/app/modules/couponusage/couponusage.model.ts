import { Schema, model } from "mongoose";
import { ICouponusage } from "./couponusage.interface";

/** Couponusage schema definition */
const CouponusageSchema = new Schema<ICouponusage>(
  {
    coupon_id: { type: Schema.Types.ObjectId, ref: "Coupon", required: true },
    user_id: { type: Schema.Types.ObjectId, ref: "User", required: true },
    used_count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, versionKey: false }
);

export const CouponusageModel = model<ICouponusage>(
  "Couponusage",
  CouponusageSchema
);