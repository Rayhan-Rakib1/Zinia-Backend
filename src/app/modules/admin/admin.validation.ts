import { z } from "zod";

/** Validation schema for logging in Admin */
const loginAdminSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(6),
  }),
});

export const adminValidation = {
  loginAdminSchema,
};