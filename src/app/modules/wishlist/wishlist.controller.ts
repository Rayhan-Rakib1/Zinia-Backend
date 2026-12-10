import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { generateSessionId, getRequestSessionId } from "../../utils/sessionId";
import { wishlistServices } from "./wishlist.service";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 15 * 24 * 60 * 60 * 1000,
};

const getSessionForWishlist = (req: any, res: any) => {
  const existingSessionId = getRequestSessionId(req.cookies);
  if (existingSessionId) return existingSessionId;

  const sessionId = generateSessionId();
  res.cookie("session_id", sessionId, cookieOptions);
  return sessionId;
};

const getMyWishlist = catchAsync(async (req, res) => {
  const result = await wishlistServices.getWishlist(
    getRequestSessionId(req.cookies),
    req.cookies.access_token
  );
  sendResponse(res, { message: "Wishlist retrieved successfully", data: result });
});

const toggleWishlist = catchAsync(async (req, res) => {
  const sessionId = getSessionForWishlist(req, res);
  const result = await wishlistServices.toggleWishlist(
    req.body,
    sessionId,
    req.cookies.access_token
  );

  res.cookie("session_id", sessionId, cookieOptions);
  sendResponse(res, {
    message: "Wishlist updated successfully",
    data: {
      ...result,
      session_id: sessionId,
    },
  });
});

export const wishlistControllers = {
  getMyWishlist,
  toggleWishlist,
};
