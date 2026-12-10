import { Schema, model } from "mongoose";
import { ICart } from "./cart.interface";

const CartSchema = new Schema(
  {
    session_id: { type: String, default: null },
    customer_id: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        variant: { type: Schema.Types.ObjectId, ref: "ProductVariant", default: null },
        quantity: { type: Number, required: true, default: 1 }
      }
    ]
  },
  {
    timestamps: { createdAt: "created_at", updatedAt: "updated_at" },
    versionKey: false
  }
);

CartSchema.index(
  { updated_at: 1 },
  {
    expireAfterSeconds: 15 * 24 * 60 * 60,
    partialFilterExpression: { customer_id: null },
  }
);
CartSchema.index(
  { session_id: 1 },
  {
    unique: true,
    partialFilterExpression: { session_id: { $type: "string" }, customer_id: null },
  }
);
CartSchema.index(
  { customer_id: 1 },
  {
    unique: true,
    partialFilterExpression: { customer_id: { $type: "objectId" } },
  }
);

export const CartModel = model<ICart>("Cart", CartSchema);
