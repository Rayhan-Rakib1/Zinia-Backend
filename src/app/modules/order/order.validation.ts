import { z } from "zod";

const orderStatusSchema = z.enum([
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
]);

const paymentStatusSchema = z.enum([
  "UNPAID",
  "PAID",
  "REFUND_PENDING",
  "REFUNDED",
  "FAILED",
]);

const checkoutSourceSchema = z.enum(["CART", "BUY_NOW"]).optional();

const buyNowSchema = z.object({
  product: z.string().trim().min(1, "Product is required"),
  variant: z.string().trim().optional(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
});

const customerSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  email: z.string().trim().email("Invalid email format").optional().or(z.literal("")),
});

const shippingSchema = z.object({
  label: z.string().trim().optional(),
  district: z.string().trim().min(1, "District is required"),
  city: z.string().trim().optional(),
  area: z.string().trim().optional(),
  address_line: z.string().trim().min(1, "Address is required"),
  customer_notes: z.string().trim().optional(),
});

const legacyItemSchema = z.object({
  product: z.string().trim().min(1, "Product is required"),
  variant: z.string().trim().optional(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
});

/** Validation schema for creating Order */
const createOrderSchema = z.object({
  body: z
    .object({
      source: checkoutSourceSchema,
      customer: customerSchema,
      items: z.array(legacyItemSchema).optional(),
      buy_now: buyNowSchema.optional(),
      coupon_code: z.string().trim().min(1, "Coupon code is required").optional(),
      shipping: shippingSchema,
      payment_method: z.literal("COD"),
    })
    .superRefine((body, ctx) => {
      if (body.source === "BUY_NOW" && !body.buy_now) {
        ctx.addIssue({
          code: "custom",
          path: ["buy_now"],
          message: "Buy now item is required",
        });
      }
    }),
});

/** Validation schema for previewing Order */
const previewOrderSchema = z.object({
  body: z
    .object({
      source: checkoutSourceSchema,
      buy_now: buyNowSchema.optional(),
      coupon_code: z.string().trim().min(1, "Coupon code is required").optional(),
    })
    .superRefine((body, ctx) => {
      if (body.source === "BUY_NOW" && !body.buy_now) {
        ctx.addIssue({
          code: "custom",
          path: ["buy_now"],
          message: "Buy now item is required",
        });
      }
    }),
});

const guestTrackOrderSchema = z.object({
  body: z.object({
    order_reference: z.string().trim().min(1, "Order number or short code is required"),
    phone: z.string().trim().min(1, "Phone number is required"),
  }),
});

const updateOrderStatusSchema = z.object({
  body: z.object({
    status: orderStatusSchema,
    note: z.string().trim().max(500, "Note must be 500 characters or less").optional(),
  }),
});

const updatePaymentStatusSchema = z.object({
  body: z.object({
    payment_status: paymentStatusSchema,
    note: z.string().trim().max(500, "Note must be 500 characters or less").optional(),
  }),
});

const adminCreateOrderSchema = z.object({
  body: z.object({
    customer: customerSchema,
    items: z.array(legacyItemSchema).min(1, "At least one product is required"),
    coupon_code: z.string().trim().min(1, "Coupon code is required").optional(),
    shipping: shippingSchema,
    payment_method: z.literal("COD"),
    notes: z.string().trim().max(500, "Note must be 500 characters or less").optional(),
  }),
});

/** Validation schema for order ID parameter */
const orderIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Order ID is required"),
  }),
});

export const orderValidation = {
  createOrderSchema,
  previewOrderSchema,
  guestTrackOrderSchema,
  updateOrderStatusSchema,
  updatePaymentStatusSchema,
  adminCreateOrderSchema,
  orderIdParamSchema,
};
