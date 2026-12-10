import { Router } from "express";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";
import { analyticsControllers } from "./analytics.controller";

const router = Router();

router.get(
  "/admin/overview",
  AuthorizeRequest(USERROLE.ADMIN),
  analyticsControllers.getDashboardOverview
);

export const analyticsRoutes = router;
