import { authServices } from "./auth.service";
import { customerServices } from "../customer/customer.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import config from "../../config";
import { getRequestSessionId } from "../../utils/sessionId";
import { cartServices } from "../cart/cart.service";
import { wishlistServices } from "../wishlist/wishlist.service";
import { addressServices } from "../address/address.service";

const mergeGuestCommerceIntoCustomer = async (sessionId: string | undefined, customerId: string) => {
  await Promise.all([
    cartServices.mergeSessionCartIntoCustomer(sessionId, customerId),
    wishlistServices.mergeSessionWishlistIntoCustomer(sessionId, customerId),
    addressServices.mergeSessionAddressesIntoCustomer(sessionId, customerId),
  ]);
};

/** Register a new user */
const register = catchAsync(async (req, res) => {
  const result = await authServices.register(req.body);
  await mergeGuestCommerceIntoCustomer(
    getRequestSessionId(req.cookies),
    result.customer._id.toString()
  );
  const isProduction = config.node_env === "production";

  res.cookie("access_token", result.tokens.accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
    domain: isProduction ? ".zinniabd.com" : undefined,
  });
  sendResponse(res, { message: "User registered successfully", data: result });
});

/** Login user */
const login = catchAsync(async (req, res) => {
  const result = await authServices.login(req.body);
  await mergeGuestCommerceIntoCustomer(
    getRequestSessionId(req.cookies),
    result.customer._id.toString()
  );
  const isProduction = config.node_env === "production";

  res.cookie("access_token", result.tokens.accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
    domain: isProduction ? ".zinniabd.com" : undefined,
  });
  sendResponse(res, { message: "User logged in successfully", data: result });
});

/** Google OAuth callback */
const googleCallback = catchAsync(async (req, res) => {
  const customer = req.user as any;
  const result = await authServices.socialLogin(customer);
  await mergeGuestCommerceIntoCustomer(
    getRequestSessionId(req.cookies),
    result.customer._id.toString()
  );
  const isProduction = config.node_env === "production";

  res.cookie("access_token", result.tokens.accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
    domain: isProduction ? ".zinniabd.com" : undefined,
  });

  // Redirect to frontend with success or return JSON
  if (config.client_url) {
    return res.redirect(`${config.client_url}/auth/social-callback?success=true`);
  }

  sendResponse(res, { message: "Google login successful", data: result });
});

/** Forgot password - send OTP */
const forgotPassword = catchAsync(async (req, res) => {
  const result = await authServices.forgotPassword(req.body);
  sendResponse(res, { message: "OTP sent successfully", data: result });
});

/** Verify OTP */
const verifyOTP = catchAsync(async (req, res) => {
  const result = await authServices.verifyOTP(req.body);
  sendResponse(res, { message: "OTP verified successfully", data: result });
});

/** Reset password */
const resetPassword = catchAsync(async (req, res) => {
  const result = await authServices.resetPassword(req.body);
  sendResponse(res, { message: "Password reset successfully", data: result });
});

/** Get current customer (me) */
const getMe = catchAsync(async (req, res) => {
  const user = req.user as any;
  const result = await customerServices.getCustomerById(user.id);
  sendResponse(res, { message: "Current customer retrieved successfully", data: result });
});

export const authControllers = {
  register,
  login,
  googleCallback,
  forgotPassword,
  verifyOTP,
  resetPassword,
  getMe,
};
