import { z } from "zod";

/** Validation schema for creating Productvariant */
const createProductvariantSchema = z.object({
  body: z.object({
    // Add validation rules
  }),
});

export const productvariantValidation = {
  createProductvariantSchema,
};