import { z } from "zod";

const addressBodySchema = z.object({
  label: z.string().trim().optional(),
  full_name: z.string().trim().min(1, "Full name is required"),
  phone: z.string().trim().min(1, "Phone is required"),
  district: z.string().trim().min(1, "District is required"),
  city: z.string().trim().optional(),
  area: z.string().trim().optional().nullable(),
  address_line: z.string().trim().min(1, "Address is required"),
  is_default: z.boolean().optional(),
});

/** Validation schema for creating Address */
const createAddressSchema = z.object({
  body: addressBodySchema,
});

const updateAddressSchema = z.object({
  body: addressBodySchema.partial().refine((data) => Object.keys(data).length > 0, {
    message: "At least one address field is required",
  }),
});

export const addressValidation = {
  createAddressSchema,
  updateAddressSchema,
};
