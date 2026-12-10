import { addressServices } from "./address.service";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { generateSessionId, getRequestSessionId } from "../../utils/sessionId";
import { Request, Response } from "express";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 15 * 24 * 60 * 60 * 1000,
};

const ensureSessionId = (req: Request, res: Response) => {
  const existingSessionId = getRequestSessionId(req.cookies);
  if (existingSessionId) return existingSessionId;

  const sessionId = generateSessionId();
  res.cookie("session_id", sessionId, cookieOptions);
  return sessionId;
};

/** Create a new Address */
const createAddress = catchAsync(async (req, res) => {
  const result = await addressServices.createAddress(req.body);
  sendResponse(res, { message: "New Address created successfully", data: result });
});

/** Get a single Address by ID */
const getSingleAddress = catchAsync(async (req, res) => {
  const result = await addressServices.getAddressById(req.params.id as string);
  sendResponse(res, { message: "Address retrieved successfully", data: result });
});

/** Get all Addresss */
const getAllAddress = catchAsync(async (req, res) => {
  const result = await addressServices.getAllAddress(req.query);
  sendResponse(res, { message: "Addresss retrieved successfully", data: result });
});

const getMyAddresses = catchAsync(async (req, res) => {
  const result = await addressServices.getMyAddresses(
    getRequestSessionId(req.cookies),
    req.cookies.access_token
  );
  sendResponse(res, { message: "Addresses retrieved successfully", data: result });
});

const createMyAddress = catchAsync(async (req, res) => {
  const result = await addressServices.createMyAddress(req.user.id, req.body);
  sendResponse(res, { message: "Address created successfully", data: result });
});

const updateMyAddress = catchAsync(async (req, res) => {
  const result = await addressServices.updateMyAddress(
    req.user.id,
    req.params.id as string,
    req.body
  );
  sendResponse(res, { message: "Address updated successfully", data: result });
});

const makeMyAddressDefault = catchAsync(async (req, res) => {
  const result = await addressServices.makeMyAddressDefault(
    req.user.id,
    req.params.id as string
  );
  sendResponse(res, { message: "Default address updated successfully", data: result });
});

const deleteMyAddress = catchAsync(async (req, res) => {
  const result = await addressServices.deleteMyAddress(req.user.id, req.params.id as string);
  sendResponse(res, { message: "Address removed successfully", data: result });
});

const saveCheckoutAddress = catchAsync(async (req, res) => {
  const sessionId = ensureSessionId(req, res);
  const result = await addressServices.saveCheckoutAddress(
    req.body,
    sessionId,
    req.cookies.access_token
  );

  res.cookie("session_id", sessionId, cookieOptions);
  sendResponse(res, {
    message: "Address saved successfully",
    data: {
      ...result.toObject(),
      session_id: sessionId,
    },
  });
});

export const addressControllers = {
  createAddress,
  getSingleAddress,
  getAllAddress,
  getMyAddresses,
  createMyAddress,
  updateMyAddress,
  makeMyAddressDefault,
  deleteMyAddress,
  saveCheckoutAddress,
};
