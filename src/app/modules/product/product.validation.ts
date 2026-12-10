import { z } from "zod";

/** Variant item schema for product variants */
const variantItemSchema = z.object({
  name: z.string().min(1, "Variant name is required"),
  value: z.string().min(1, "Variant value is required"),
});

const specificationItemSchema = z.object({
  key: z.string().min(1, "Specification key is required"),
  value: z.string().min(1, "Specification value is required"),
});

const jsonArrayField = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess(
    (val) => {
      if (typeof val === "string") {
        try {
          return JSON.parse(val);
        } catch {
          return val;
        }
      }
      return val;
    },
    schema
  );

const stringArrayField = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return val.split(",").map((item) => item.trim()).filter(Boolean);
      }
    }
    return val;
  },
  z.array(z.string().trim()).transform((values) => values.filter(Boolean))
);

const booleanField = z.preprocess(
  (val) => {
    if (val === "true") return true;
    if (val === "false") return false;
    return val;
  },
  z.boolean()
);

const nullableDateField = z.preprocess(
  (val) => {
    if (val === "" || val === "null" || val === "undefined") return null;
    return val;
  },
  z.coerce.date().nullable()
);

/** Product variant schema - using coerce for form-data compatibility */
const productVariantSchema = z.object({
  sku: z.string().optional(),
  cost_price: z.coerce.number().positive("Cost price must be positive"),
  compare_at_price: z.coerce.number().positive().optional(),
  price: z.coerce.number().positive("Price must be positive"),
  stock_quantity: z.coerce.number().int().min(0, "Stock quantity must be non-negative").optional(),
  variant: z.array(variantItemSchema).min(1, "At least one variant combination is required"),
  is_active: booleanField.optional(),
});

/** Validation schema for creating Product */
const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Name is required"),
    slug: z.string().min(1, "Slug is required"),
    description: z.string().min(1, "Description is required"),
    type: z.enum(["SIMPLE", "VARIABLE"], {
      error: "Type must be either SIMPLE or VARIABLE",
    }),
    status: z.enum(["DRAFT", "ACTIVE", "OUT_OF_STOCK", "DISCONTINUED"]).optional(),
    category: z.string().min(1, "Category is required"),
    specification: jsonArrayField(z.array(specificationItemSchema)).optional(),
    // SIMPLE product fields - using coerce for form-data compatibility
    cost_price: z.coerce.number().positive("Cost price must be positive").optional(),
    price: z.coerce.number().positive("Price must be positive").optional(),
    compare_at_price: z.coerce.number().positive().optional(),
    sku: z.string().optional(),
    stock_quantity: z.coerce.number().int().min(0).optional(),
    low_stock_threshold: z.coerce.number().int().positive().optional(),
    // VARIABLE product fields - parse JSON string from form-data
    variants: jsonArrayField(z.array(productVariantSchema).optional()),
    // Common fields
    is_featured: booleanField.optional(),
    is_new_arrival: booleanField.optional(),
    new_arrival_start: nullableDateField.optional(),
    new_arrival_end: nullableDateField.optional(),
    new_arrival_sort_order: z.coerce.number().default(0).optional(),
    arrival_date: nullableDateField.optional(),
    meta_title: z.string().optional(),
    meta_description: z.string().optional(),
    meta_keywords: stringArrayField.optional(),
    tag: stringArrayField.optional(),
    meta_image: z.string().optional(),
    images: z.array(z.string()).optional(),
  }).refine((data) => {
    // For SIMPLE products, price and cost_price are required
    if (data.type === "SIMPLE") {
      return data.cost_price !== undefined && data.price !== undefined;
    }
    // For VARIABLE products, variants array is required with at least one variant
    if (data.type === "VARIABLE") {
      return data.variants && data.variants.length > 0;
    }
    return true;
  }, {
    message: "SIMPLE products require cost_price and price. VARIABLE products require variants array with at least one variant.",
  }),
});

/** Validation schema for updating Product */
const updateProductSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional(),
    slug: z.string().min(1).optional(),
    description: z.string().min(1).optional(),
    type: z.enum(["SIMPLE", "VARIABLE"]).optional(),
    status: z.enum(["DRAFT", "ACTIVE", "OUT_OF_STOCK", "DISCONTINUED"]).optional(),
    category: z.string().min(1).optional(),
    specification: jsonArrayField(z.array(specificationItemSchema)).optional(),
    cost_price: z.preprocess(
      (val) => (val === 'null' || val === 'undefined' ? undefined : val),
      z.coerce.number().positive().optional()
    ),
    price: z.preprocess(
      (val) => (val === 'null' || val === 'undefined' ? undefined : val),
      z.coerce.number().positive().optional()
    ),
    compare_at_price: z.preprocess(
      (val) => (val === 'null' || val === 'undefined' ? undefined : val),
      z.coerce.number().positive().optional()
    ),
    sku: z.string().optional(),
    stock_quantity: z.coerce.number().int().min(0).optional(),
    low_stock_threshold: z.coerce.number().int().positive().optional(),
    variants: jsonArrayField(z.array(productVariantSchema).optional()),
    is_featured: booleanField.optional(),
    is_new_arrival: booleanField.optional(),
    new_arrival_start: nullableDateField.optional(),
    new_arrival_end: nullableDateField.optional(),
    new_arrival_sort_order: z.coerce.number().optional(),
    arrival_date: nullableDateField.optional(),
    meta_title: z.string().optional(),
    meta_description: z.string().optional(),
    meta_keywords: stringArrayField.optional(),
    tag: stringArrayField.optional(),
    meta_image: z.string().optional(),
    images: z.array(z.string()).optional(),
    existing_images: jsonArrayField(z.array(z.string()).optional()).optional(),
    removed_images: jsonArrayField(z.array(z.string()).optional()).optional(),
  }),
});

export const productValidation = {
  createProductSchema,
  updateProductSchema,
};
