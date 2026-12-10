import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import { generateSessionId, getRequestSessionId } from "../../utils/sessionId";
import sendResponse from "../../utils/sendResponse";
import { landingPageServices } from "./landingpage.service";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 15 * 24 * 60 * 60 * 1000,
};

const getSessionForLandingOrder = (req: Request, res: Response) => {
  const existingSessionId = getRequestSessionId(req.cookies);
  if (existingSessionId) return existingSessionId;

  const sessionId = generateSessionId();
  res.cookie("session_id", sessionId, cookieOptions);
  return sessionId;
};

const getRequestIp = (req: Request) => {
  const forwardedFor = req.headers["x-forwarded-for"];
  if (typeof forwardedFor === "string") {
    return forwardedFor.split(",")[0]?.trim();
  }

  if (Array.isArray(forwardedFor)) {
    return forwardedFor[0];
  }

  return req.ip;
};

const createLandingPage = catchAsync(async (req, res) => {
  const result = await landingPageServices.createLandingPage(req.body, req.user?.id);
  sendResponse(res, { message: "Landing page created successfully", data: result });
});

const updateLandingPage = catchAsync(async (req, res) => {
  const result = await landingPageServices.updateLandingPage(req.params.id as string, req.body);
  sendResponse(res, { message: "Landing page updated successfully", data: result });
});

const deleteLandingPage = catchAsync(async (req, res) => {
  const result = await landingPageServices.deleteLandingPage(req.params.id as string);
  sendResponse(res, { message: "Landing page deleted successfully", data: result });
});

const getAllLandingPages = catchAsync(async (req, res) => {
  const result = await landingPageServices.getAllLandingPages(req.query);
  sendResponse(res, {
    message: "Landing pages retrieved successfully",
    data: result.data,
    meta: result.meta,
  });
});

const getLandingPageById = catchAsync(async (req, res) => {
  const result = await landingPageServices.getLandingPageById(req.params.id as string);
  sendResponse(res, { message: "Landing page retrieved successfully", data: result });
});

const getPublicLandingPageBySlug = catchAsync(async (req, res) => {
  const result = await landingPageServices.getPublicLandingPageBySlug(req.params.slug as string);
  sendResponse(res, { message: "Landing page retrieved successfully", data: result });
});

const submitLandingPageOrder = catchAsync(async (req, res) => {
  const sessionId = getSessionForLandingOrder(req, res);
  const result = await landingPageServices.submitLandingPageOrder({
    slug: req.params.slug as string,
    data: req.body,
    sessionId,
    accessToken: req.cookies.access_token,
    ip: getRequestIp(req),
    userAgent: req.headers["user-agent"],
  });

  res.cookie("session_id", sessionId, cookieOptions);

  sendResponse(res, {
    message: "Order placed successfully",
    data: {
      ...(result as Record<string, unknown>),
      session_id: sessionId,
    },
  });
});

export const landingPageControllers = {
  createLandingPage,
  updateLandingPage,
  deleteLandingPage,
  getAllLandingPages,
  getLandingPageById,
  getPublicLandingPageBySlug,
  submitLandingPageOrder,
};
