import { Schema, model } from "mongoose";
import { IWishlist } from "./wishlist.interface";

const WishlistSchema = new Schema<IWishlist>(
  {
    session_id: { type: String, default: null },
    customer_id: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    variant: { type: Schema.Types.ObjectId, ref: "ProductVariant", default: null, index: true },
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false,
  }
);

WishlistSchema.index(
  { updated_at: 1 },
  {
    expireAfterSeconds: 15 * 24 * 60 * 60,
    partialFilterExpression: { customer_id: null },
  }
);
WishlistSchema.index(
  { customer_id: 1, product: 1, variant: 1 },
  {
    unique: true,
    partialFilterExpression: { customer_id: { $type: "objectId" } },
  }
);
WishlistSchema.index(
  { session_id: 1, product: 1, variant: 1 },
  {
    unique: true,
    partialFilterExpression: { session_id: { $type: "string" }, customer_id: null },
  }
);

export const WishlistModel = model<IWishlist>("Wishlist", WishlistSchema);
