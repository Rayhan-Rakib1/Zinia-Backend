import { Document, Types } from "mongoose";

export interface ICouponusage extends Document {
  coupon_id: Types.ObjectId;
  user_id: Types.ObjectId;
  used_count: number;
}