import { z } from "zod";

const toggleWishlistSchema = z.object({
  body: z.object({
    product: z.string().min(1, "Product ID is required"),
    variant: z.string().optional().nullable(),
  }),
});

export const wishlistValidation = {
  toggleWishlistSchema,
};
