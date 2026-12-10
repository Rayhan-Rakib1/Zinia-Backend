import { z } from "zod";

/** Validation schema for creating Coupon */
const createCouponSchema = z.object({
  body: z.object({
    code: z.string().min(3, "Coupon code must be at least 3 characters").max(50, "Coupon code cannot exceed 50 characters"),
    description: z.string().optional(),
    type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]),
    discount_value: z.coerce.number().min(0, "Discount value must be positive"),
    max_discount_amount: z.coerce.number().min(0, "Max discount amount must be positive"),
    min_purchase_amount: z.coerce.number().min(0, "Min purchase amount must be positive"),
    applicable_type: z.enum(["ALL", "PRODUCTS", "CATEGORIES"]).default("ALL"),
    applicable_products: z.array(z.string()).optional(),
    applicable_categories: z.array(z.string()).optional(),
    usage_limit: z.coerce.number().min(1, "Usage limit must be at least 1"),
    per_user_limit: z.coerce.number().min(1, "Per user limit must be at least 1"),
    is_active: z.boolean().optional().default(true),
    is_featured: z.boolean().default(false),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }),
    end_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid end date",
    }),
    status: z.enum(["ACTIVE", "INACTIVE", "EXPIRED", "SCHEDULED"]).default("ACTIVE"),
  })
    .refine(
      (data) => {
        if (data.type === "PERCENTAGE") {
          return data.discount_value <= 100;
        }
        return true;
      },
      {
        message: "Percentage discount cannot exceed 100%",
        path: ["discount_value"],
      }
    )
    .refine(
      (data) => {
        const startDate = new Date(data.start_date);
        const endDate = new Date(data.end_date);
        return endDate > startDate;
      },
      {
        message: "End date must be after start date",
        path: ["end_date"],
      }
    )
});

/** Validation schema for applying Coupon */
const applyCouponSchema = z.object({
  body: z.object({
    code: z.string().min(1, "Coupon code is required"),
    user_id: z.string().optional(),
    subtotal: z.coerce.number().min(0, "Subtotal must be positive"),
    shipping_cost: z.coerce.number().min(0, "Shipping cost must be positive").optional(),
    product_ids: z.array(z.string()).optional(),
    category_ids: z.array(z.string()).optional(),
    items: z.array(z.object({
      product_id: z.string().min(1, "Product ID is required"),
      category_id: z.string().nullable().optional(),
      subtotal: z.coerce.number().min(0, "Item subtotal must be positive"),
    })).optional(),
  }),
});

/** Validation schema for updating Coupon */
const updateCouponSchema = z.object({
  body: z.object({
    code: z.string().min(3).max(50).optional(),
    description: z.string().optional(),
    type: z.enum(["PERCENTAGE", "FIXED", "FREE_SHIPPING"]).optional(),
    discount_value: z.number().min(0).optional(),
    max_discount_amount: z.number().min(0).optional(),
    min_purchase_amount: z.number().min(0).optional(),
    free_shipping_amount: z.number().min(0).optional(),
    applicable_type: z.enum(["ALL", "PRODUCTS", "CATEGORIES", "USERS"]).optional(),
    applicable_products: z.array(z.string()).optional(),
    applicable_categories: z.array(z.string()).optional(),
    applicable_users: z.array(z.string()).optional(),
    usage_limit: z.number().min(1).optional(),
    per_user_limit: z.number().min(1).optional(),
    start_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid start date",
    }).optional(),
    end_date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid end date",
    }).optional(),
    status: z.enum(["ACTIVE", "INACTIVE", "EXPIRED", "SCHEDULED"]).optional(),
    is_active: z.boolean().optional(),
    is_featured: z.boolean().optional(),
  }),
});

export const couponValidation = {
  createCouponSchema,
  applyCouponSchema,
  updateCouponSchema,
};
