import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { metaServices } from "./meta.service";

const getClientIp = (value: unknown) => {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
};

const sendEvent = catchAsync(async (req, res) => {
  const result = await metaServices.sendServerEvent(req.body, {
    ip: getClientIp(req.headers["x-forwarded-for"]) || req.socket.remoteAddress,
    userAgent: req.headers["user-agent"],
  });

  sendResponse(res, {
    message: result.message,
    data: result,
    success: result.status !== "error",
  });
});

export const metaControllers = {
  sendEvent,
};
