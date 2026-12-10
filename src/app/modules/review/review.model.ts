import { Schema, model } from "mongoose";
import { IReview } from "./review.interface";

const ReviewSchema = new Schema<IReview>(
  {
    customer_id: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    product_id: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    order_id: { type: Schema.Types.ObjectId, ref: "Order", default: null },
    rating: { type: Number, required: true, min: 1, max: 5, index: true },
    title: { type: String, default: null },
    comment: { type: String, required: true },
    images: [{ type: String }],
    is_verified_purchase: { type: Boolean, default: false },
    is_visible: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

ReviewSchema.index({ customer_id: 1, product_id: 1 }, { unique: true });

export const ReviewModel = model<IReview>("Review", ReviewSchema);