import { Document, Types } from "mongoose";
import { CouponType } from "../coupon/coupon.interface";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED"
  | "RETURNED"
  | "REFUNDED";

export type PaymentMethod = "COD" | "BKASH" | "NAGAD" | "ROCKET" | "CARD" | "SSLCOMMERZ";

export type PaymentStatus = "UNPAID" | "PAID" | "REFUND_PENDING" | "REFUNDED" | "FAILED";

export type OrderSource = "CHECKOUT" | "ADMIN" | "LANDING_PAGE";

export interface IOrderStatusHistory {
  previous_status: OrderStatus | null;
  new_status: OrderStatus;
  changed_by?: Types.ObjectId | null;
  changed_at: Date;
  note?: string | null;
}

export interface IPaymentStatusHistory {
  previous_status: PaymentStatus | null;
  new_status: PaymentStatus;
  changed_by?: Types.ObjectId | null;
  changed_at: Date;
  note?: string | null;
}

export interface IOrder extends Document {
  order_number: string;
  order_search_key: string;
  order_short_code: string;
  source: OrderSource;
  landing_page?: Types.ObjectId | null;
  customer: Types.ObjectId;
  order_items: Types.ObjectId[];
  shipping_full_name: string;
  shipping_phone: string;
  shipping_area: string;
  shipping_address_line: string;
  shipping_city: string;
  shipping_district: string;
  subtotal: number;
  shipping_cost: number;
  discount: number;
  total: number;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  transaction_id?: string;
  paid_at?: Date;
  courier_name?: string;
  tracking_number?: string;
  confirmed_at?: Date;
  processing_at?: Date;
  shipped_at?: Date;
  delivered_at?: Date;
  completed_at?: Date;
  cancelled_at?: Date;
  returned_at?: Date;
  refunded_at?: Date;
  notes?: string;
  customer_notes?: string;
  status_history?: IOrderStatusHistory[];
  payment_status_history?: IPaymentStatusHistory[];
  coupon: {
    coupon_id?: Types.ObjectId,
    coupon_code: string,
    coupon_type: CouponType,
    discount_value: number | null,
    discount_applied: number
    shipping_discount_applied?: number
    max_discount_amount: number
    usage_recorded?: boolean
  }
  created_at: Date;
  updated_at: Date;
}
