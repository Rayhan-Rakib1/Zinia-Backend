import { z } from "zod";

/** Validation schema for creating Customer */
const createCustomerSchema = z.object({
  body: z.object({
    // Add validation rules
  }),
});

/** Validation schema for customer query parameters */
const customerQuerySchema = z.object({
  query: z.object({
    page: z.string().optional(),
    limit: z.string().optional(),
    searchTerm: z.string().optional(),
    status: z.enum(["ACTIVE", "BLOCKED", "ALL"]).optional(),
  }),
});

/** Validation schema for updating Customer status */
const updateCustomerStatusSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Customer id is required"),
  }),
  body: z.object({
    status: z.enum(["ACTIVE", "BLOCKED"]),
  }),
});

export const customerValidation = {
  createCustomerSchema,
  customerQuerySchema,
  updateCustomerStatusSchema,
};
