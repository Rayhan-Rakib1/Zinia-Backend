import { Router } from "express";
import { adminControllers } from "./admin.controller";
import validateRequest from "../../middlewares/validateRequest";
import { adminValidation } from "./admin.validation";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Login Admin */
router.post(
  "/login",
  validateRequest(adminValidation.loginAdminSchema),
  adminControllers.loginAdmin
);

router.get("/me", AuthorizeRequest(USERROLE.ADMIN), adminControllers.getMe);
router.post("/logout", adminControllers.logoutAdmin);

export const adminRoutes = router;
