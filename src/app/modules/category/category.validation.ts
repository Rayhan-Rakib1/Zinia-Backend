import { z } from "zod";

const booleanField = z.preprocess(
  (val) => {
    if (val === "true") return true;
    if (val === "false") return false;
    return val;
  },
  z.boolean()
);

/** Validation schema for creating Category */
const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1, "Category name is required"),
    slug: z.string().min(1, "Category slug is required"),
    parent_id: z.string().optional(),
    is_active: booleanField.optional().default(true),
    is_featured: booleanField.optional().default(false),
    category_image: z.string().optional(),
  }),
});

/** Validation schema for updating Category (only name) */
const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().optional(),
    is_active: booleanField.optional(),
    is_featured: booleanField.optional(),
    category_image: z.string().optional(),
  }),
});

export const categoryValidation = {
  createCategorySchema,
  updateCategorySchema,
};
