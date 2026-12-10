import { z } from "zod";

/** Validation schema for creating Orderitem */
const createOrderitemSchema = z.object({
  body: z.object({
    // Add validation rules
  }),
});

export const orderitemValidation = {
  createOrderitemSchema,
};