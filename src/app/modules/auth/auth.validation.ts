import { z } from "zod";

/** Validation schema for user registration */
const registerSchema = z.object({
  body: z.object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email format"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    phone: z.string().min(1, "Phone is required"),
  }),
});

/** Validation schema for user login */
const loginSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email format"),
    password: z.string().min(1, "Password is required"),
  }),
});

/** Validation schema for forgot password */
const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email format"),
  }),
});

/** Validation schema for OTP verification */
const verifyOTPSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email format"),
    otp: z.string().min(1, "OTP is required"),
  }),
});

/** Validation schema for reset password */
const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().email("Invalid email format"),
    otp: z.string().min(1, "OTP is required"),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
  }),
});

export const authValidation = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  verifyOTPSchema,
  resetPasswordSchema,
};
