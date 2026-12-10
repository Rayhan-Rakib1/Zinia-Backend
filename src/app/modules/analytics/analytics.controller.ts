import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { analyticsServices } from "./analytics.service";

const getDashboardOverview = catchAsync(async (req, res) => {
  const result = await analyticsServices.getDashboardOverview(req.query);
  sendResponse(res, {
    message: "Dashboard analytics retrieved successfully",
    data: result,
  });
});

export const analyticsControllers = {
  getDashboardOverview,
};
