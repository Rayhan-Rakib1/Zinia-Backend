import { Router } from "express";
import AuthorizeRequest, { RejectBlockedCustomerToken } from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { USERROLE } from "../user/user.const";
import { landingPageControllers } from "./landingpage.controller";
import { landingPageValidation } from "./landingpage.validation";

const router = Router();

router.get("/public/:slug", landingPageControllers.getPublicLandingPageBySlug);

router.post(
  "/public/:slug/order",
  RejectBlockedCustomerToken,
  validateRequest(landingPageValidation.submitLandingPageOrderSchema),
  landingPageControllers.submitLandingPageOrder
);

router.get("/admin/all", AuthorizeRequest(USERROLE.ADMIN), landingPageControllers.getAllLandingPages);

router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(landingPageValidation.createLandingPageSchema),
  landingPageControllers.createLandingPage
);

router.get(
  "/admin/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(landingPageValidation.landingPageIdParamSchema),
  landingPageControllers.getLandingPageById
);

router.patch(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(landingPageValidation.updateLandingPageSchema),
  landingPageControllers.updateLandingPage
);

router.delete(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(landingPageValidation.landingPageIdParamSchema),
  landingPageControllers.deleteLandingPage
);

export const landingPageRoutes = router;
