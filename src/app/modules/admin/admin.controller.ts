import { adminServices } from "./admin.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import {
  ADMIN_AUTH_COOKIE_NAME,
  AUTH_COOKIE_MAX_AGE,
} from "../../constants/auth";

const getAdminCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: AUTH_COOKIE_MAX_AGE,
  path: "/",
});

/** Create a new Admin */
const loginAdmin = catchAsync(async (req, res) => {
  const result = await adminServices.loginAdmin(req.body);

  res.cookie(ADMIN_AUTH_COOKIE_NAME, result, getAdminCookieOptions());
  sendResponse(res, { message: "Login Successful", data: result });
});

const getMe = catchAsync(async (req, res) => {
  const result = await adminServices.getAdminProfile(req.user.id);

  sendResponse(res, { message: "Admin session found", data: result });
});

const logoutAdmin = catchAsync(async (req, res) => {
  res.clearCookie(ADMIN_AUTH_COOKIE_NAME, {
    path: "/",
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });
  sendResponse(res, { message: "Logged out successfully", data: null });
});

export const adminControllers = {
  loginAdmin,
  getMe,
  logoutAdmin,
};
