import { z } from "zod";

/** Validation schema for creating Variant */
const createVariantSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Variant name is required"),
    values: z.array(z.string().min(1, "Variant value cannot be empty")).min(1, "At least one variant value is required"),
  }),
});


const deleteVariantSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Variant ID is required"),
  }),
})

const editVariantSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Variant ID is required"),
  }),
  body: z.object({
    values: z.array(z.string().min(1, "Variant value cannot be empty")).min(1, "At least one variant value is required"),
  }),
})

export const variantValidation = {
  createVariantSchema,
  deleteVariantSchema,
  editVariantSchema
};