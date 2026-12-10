import { orderServices } from "./order.service";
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

const getSessionForOrder = (req: Request, res: Response) => {
  const existingSessionId = getRequestSessionId(req.cookies);
  if (existingSessionId) return existingSessionId;
  if (req.cookies.access_token) return undefined;

  const sessionId = generateSessionId();
  res.cookie("session_id", sessionId, cookieOptions);
  return sessionId;
};

/** Create a new Order */
const createOrder = catchAsync(async (req, res) => {
  const sessionId = getSessionForOrder(req, res);
  const result = await orderServices.createOrder({
    data: req.body,
    sessionId,
    accessToken: req.cookies.access_token,
  });

  if (sessionId) {
    res.cookie("session_id", sessionId, cookieOptions);
  }

  sendResponse(res, {
    message: "New Order created successfully",
    data: {
      ...(result.toObject?.() || result),
      session_id: sessionId,
    },
  });
});

const createAdminOrder = catchAsync(async (req, res) => {
  const result = await orderServices.createAdminOrder(req.body, req.user?.id);
  sendResponse(res, { message: "Order created successfully", data: result });
});

/** Preview checkout before creating an Order */
const previewOrder = catchAsync(async (req, res) => {
  const result = await orderServices.previewOrder({
    data: req.body,
    sessionId: getRequestSessionId(req.cookies),
    accessToken: req.cookies.access_token,
  });

  sendResponse(res, { message: "Checkout preview retrieved successfully", data: result });
});

/** Get a single Order by ID */
const getSingleOrder = catchAsync(async (req, res) => {
  const result = await orderServices.getOrderById(req.params.id as string);
  sendResponse(res, { message: "Order retrieved successfully", data: result });
});

const updateOrderStatus = catchAsync(async (req, res) => {
  const result = await orderServices.updateOrderStatus({
    id: req.params.id as string,
    status: req.body.status,
    changedBy: req.user?.id,
    note: req.body.note,
  });
  sendResponse(res, { message: "Order status updated successfully", data: result });
});

const updatePaymentStatus = catchAsync(async (req, res) => {
  const result = await orderServices.updatePaymentStatus({
    id: req.params.id as string,
    paymentStatus: req.body.payment_status,
    changedBy: req.user?.id,
    note: req.body.note,
  });
  sendResponse(res, { message: "Payment status updated successfully", data: result });
});

/** Get all Orders */
const getAllOrder = catchAsync(async (req, res) => {
  const result = await orderServices.getAllOrder(req.query);
  if (Array.isArray(result)) {
    sendResponse(res, { message: "Orders retrieved successfully", data: result });
    return;
  }

  sendResponse(res, {
    message: "Orders retrieved successfully",
    data: result.data,
    meta: result.meta,
  });
});

/** Get current customer's Orders */
const getMyOrders = catchAsync(async (req, res) => {
  const result = await orderServices.getCustomerOrders(req.user.id);
  sendResponse(res, { message: "Customer orders retrieved successfully", data: result });
});

/** Get a single Order for current customer */
const getMySingleOrder = catchAsync(async (req, res) => {
  const result = await orderServices.getCustomerSingleOrder(req.params.id as string, req.user.id);
  sendResponse(res, { message: "Order retrieved successfully", data: result });
});

const trackGuestOrder = catchAsync(async (req, res) => {
  const result = await orderServices.getGuestOrderBySearch(req.body.order_reference, req.body.phone);
  sendResponse(res, { message: "Order retrieved successfully", data: result });
});

export const orderControllers = {
  createOrder,
  createAdminOrder,
  previewOrder,
  getSingleOrder,
  updateOrderStatus,
  updatePaymentStatus,
  getAllOrder,
  getMyOrders,
  getMySingleOrder,
  trackGuestOrder,
};
