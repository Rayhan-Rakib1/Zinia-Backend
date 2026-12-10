import { Router } from "express";
import { bannerControllers } from "./banner.controller";
import validateRequest from "../../middlewares/validateRequest";
import { bannerValidation } from "./banner.validation";
import { upload } from "../../utils/multer";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Get all active Banners */
router.get("/", bannerControllers.getAllBanner);

/** Get all Banners (including inactive) - Admin only */
router.get(
  "/admin/all",
  AuthorizeRequest(USERROLE.ADMIN),
  bannerControllers.getAllBannersForAdmin
);

/** Create a new Banner */
router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.fields([{ name: "image", maxCount: 1 }, { name: "image_desktop", maxCount: 1 }]),
  validateRequest(bannerValidation.createBannerSchema),
  bannerControllers.createBanner
);

/** Get a single Banner by ID */
router.get(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  bannerControllers.getSingleBanner
);

/** Update Banner */
router.patch(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  upload.fields([{ name: "image", maxCount: 1 }, { name: "image_desktop", maxCount: 1 }]),
  validateRequest(bannerValidation.updateBannerSchema),
  bannerControllers.updateBanner
);

/** Toggle active status */
router.patch(
  "/:id/toggle-active",
  AuthorizeRequest(USERROLE.ADMIN),
  bannerControllers.toggleActiveStatus
);

/** Delete Banner */
router.delete(
  "/:id",
  AuthorizeRequest(USERROLE.ADMIN),
  bannerControllers.deleteBanner
);

export const bannerRoutes = router;
