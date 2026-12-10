import { Schema, model } from "mongoose";
import { IOrder } from "./order.interface";

const OrderStatusHistorySchema = new Schema(
  {
    previous_status: { type: String, default: null },
    new_status: { type: String, required: true },
    changed_by: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    changed_at: { type: Date, default: Date.now },
    note: { type: String, default: null },
  },
  { _id: false }
);

const PaymentStatusHistorySchema = new Schema(
  {
    previous_status: { type: String, default: null },
    new_status: { type: String, required: true },
    changed_by: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    changed_at: { type: Date, default: Date.now },
    note: { type: String, default: null },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
  {
    order_number: { type: String, required: true, unique: true, index: true },
    order_search_key: { type: String, required: true, unique: true, index: true },
    order_short_code: { type: String, required: true, index: true },
    source: {
      type: String,
      enum: ["CHECKOUT", "ADMIN", "LANDING_PAGE"],
      default: "CHECKOUT",
      index: true,
    },
    landing_page: { type: Schema.Types.ObjectId, ref: "LandingPage", default: null, index: true },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    order_items: [{ type: Schema.Types.ObjectId, ref: "OrderItem", default: [] }],
    shipping_full_name: { type: String, required: true },
    shipping_phone: { type: String, required: true },
    shipping_area: { type: String, required: true },
    shipping_address_line: { type: String, required: true },
    shipping_city: { type: String, required: true },
    shipping_district: { type: String, required: true, index: true },
    subtotal: { type: Number, required: true },
    shipping_cost: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: {
      type: String,
      enum: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "RETURNED", "REFUNDED"],
      default: "PENDING",
      index: true,
    },
    payment_method: {
      type: String,
      enum: ["COD", "SSLCOMMERZ"],
      required: true,
    },
    payment_status: {
      type: String,
      enum: ["UNPAID", "PAID", "REFUND_PENDING", "REFUNDED", "FAILED"],
      default: "UNPAID",
      index: true,
    },
    transaction_id: { type: String, default: null },
    paid_at: { type: Date, default: null },
    courier_name: { type: String, default: null },
    tracking_number: { type: String, default: null },
    confirmed_at: { type: Date, default: null },
    processing_at: { type: Date, default: null },
    shipped_at: { type: Date, default: null },
    delivered_at: { type: Date, default: null },
    completed_at: { type: Date, default: null },
    cancelled_at: { type: Date, default: null },
    returned_at: { type: Date, default: null },
    refunded_at: { type: Date, default: null },
    notes: { type: String, default: null },
    customer_notes: { type: String, default: null },
    status_history: { type: [OrderStatusHistorySchema], default: [] },
    payment_status_history: { type: [PaymentStatusHistorySchema], default: [] },
    coupon: {
      coupon_id: { type: Schema.Types.ObjectId, ref: "Coupon", default: null },
      coupon_code: { type: String },
      coupon_type: { type: String, enum: ["PERCENTAGE", "FIXED", "FREE_SHIPPING"] },
      discount_value: { type: Number, default: 0 },
      discount_applied: { type: Number, default: 0 },
      shipping_discount_applied: { type: Number, default: 0 },
      max_discount_amount: { type: Number, default: 0 },
      usage_recorded: { type: Boolean, default: false },
    }
  },
  { timestamps: { createdAt: "created_at", updatedAt: "updated_at" }, versionKey: false }
);

export const OrderModel = model<IOrder>("Order", OrderSchema);
