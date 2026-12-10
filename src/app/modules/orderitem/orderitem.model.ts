import { Schema, model } from "mongoose";
import { IOrderItem } from "./orderitem.interface";

const OrderItemSchema = new Schema<IOrderItem>(
  {
    order_id: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    product_id: { type: Schema.Types.ObjectId, ref: "Product", default: null, index: true },
    variant_id: { type: Schema.Types.ObjectId, ref: "ProductVariant", default: null },
    product_name: { type: String, required: true },
    variant_name: { type: String, default: null },
    product_image: { type: String, default: null },
    attributes: { type: Schema.Types.Mixed, default: null },
    unit_price: { type: Number, required: true },
    compare_at_price: { type: Number, default: 0 },
    quantity: { type: Number, required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: "created_at", updatedAt: false }, versionKey: false }
);

export const OrderItemModel = model<IOrderItem>("OrderItem", OrderItemSchema);
