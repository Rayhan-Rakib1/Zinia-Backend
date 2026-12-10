import { z } from "zod";

/** Validation schema for creating Review */
const createReviewSchema = z.object({
  body: z.object({
    // Add validation rules
  }),
});

export const reviewValidation = {
  createReviewSchema,
};