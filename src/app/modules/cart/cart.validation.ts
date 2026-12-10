import { z } from "zod";

/** Validation schema for creating Cart */
const addToCartSchema = z.object({
  body: z.object({
    quantity: z.number().int().positive("Quantity must be a positive integer"),
    product: z.string().min(1, "Product ID is required"),
    variant: z.string().optional(),
  }),
});

/** Validation schema for removing item from cart */
const removeFromCartSchema = z.object({
  body: z.object({
    product: z.string().min(1, "Product ID is required"),
    variant: z.string().optional(),
  }),
});

/** Validation schema for updating item quantity */
const updateQuantitySchema = z.object({
  body: z.object({
    product: z.string().min(1, "Product ID is required"),
    quantity: z.number().int().min(0, "Quantity must be a non-negative integer"),
    variant: z.string().optional(),
  }),
});

export const cartValidation = {
  addToCartSchema,
  removeFromCartSchema,
  updateQuantitySchema,
};
