import { Router } from "express";
import passport from "passport";
import { authControllers } from "./auth.controller";
import validateRequest from "../../middlewares/validateRequest";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";
import { authValidation } from "./auth.validation";
import config from "../../config";

const router = Router();
const getGoogleFailureRedirect = (message = "Google authentication failed") => {
  const clientUrl = config.client_url || "http://localhost:3000";
  return `${clientUrl}/auth/sign-in?error=${encodeURIComponent(message)}`;
};

/** Register a new user */
router.post(
  "/register",
  validateRequest(authValidation.registerSchema),
  authControllers.register
);

/** Login user */
router.post(
  "/login",
  validateRequest(authValidation.loginSchema),
  authControllers.login
);

/** Forgot password - send OTP */
router.post(
  "/forgot-password",
  validateRequest(authValidation.forgotPasswordSchema),
  authControllers.forgotPassword
);

/** Verify OTP */
router.post(
  "/verify-otp",
  validateRequest(authValidation.verifyOTPSchema),
  authControllers.verifyOTP
);

/** Reset password */
router.post(
  "/reset-password",
  validateRequest(authValidation.resetPasswordSchema),
  authControllers.resetPassword
);

/** Get current customer (me) */
router.get("/me", AuthorizeRequest(USERROLE.CUSTOMER), authControllers.getMe);

/** Google OAuth - initiate login */
router.get(
  "/google",
  passport.authenticate("google", { scope: ["profile", "email"] })
);

/** Google OAuth - callback */
router.get(
  "/google/callback",
  (req, res, next) => {
    passport.authenticate("google", { session: false }, (error: Error | null, user: unknown, info: { message?: string } = {}) => {
      if (error || !user) {
        return res.redirect(getGoogleFailureRedirect(info.message || error?.message));
      }

      req.user = user;
      next();
    })(req, res, next);
  },
  authControllers.googleCallback
);

/** Google OAuth - failure */
router.get("/google/failure", (req, res) => {
  res.redirect(getGoogleFailureRedirect());
});

export const authRoutes = router;
