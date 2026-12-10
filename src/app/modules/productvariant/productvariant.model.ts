import { Schema, model } from "mongoose";
import { IProductVariant } from "./productvariant.interface";

const ProductVariantSchema = new Schema<IProductVariant>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    sku: { type: String, unique: true, sparse: true, index: true },
    cost_price: { type: Number, required: true },
    compare_at_price: { type: Number, default: null },
    price: { type: Number, required: true },
    stock_quantity: { type: Number, default: 0 },
    variant: [
      {
        name: { type: String, required: true },
        value: { type: String, required: true },
      },
    ],
    is_active: { type: Boolean, default: true, index: true },
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

export const ProductVariantModel = model<IProductVariant>("ProductVariant", ProductVariantSchema);
