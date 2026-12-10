import { Router } from "express";
import { variantControllers } from "./variant.controller";
import validateRequest from "../../middlewares/validateRequest";
import { variantValidation } from "./variant.validation";
import AuthorizeRequest from "../../middlewares/auth";
import { USERROLE } from "../user/user.const";

const router = Router();

/** Create a new Variant */
router.post(
  "/",
  AuthorizeRequest(USERROLE.ADMIN),
  validateRequest(variantValidation.createVariantSchema),
  variantControllers.createVariant
);


// Delete A Variatns
router.delete("/:id", AuthorizeRequest(USERROLE.ADMIN), validateRequest(variantValidation.deleteVariantSchema), variantControllers.deleteVariant)

// Edit A Variants 
router.patch("/:id", AuthorizeRequest(USERROLE.ADMIN), validateRequest(variantValidation.editVariantSchema), variantControllers.editVariant)

//============== Public Routers========

// Get All variants 
router.get("/", variantControllers.getAllVariant)


// Get Single Variant
router.get("/:id", validateRequest(variantValidation.deleteVariantSchema), variantControllers.getSingleVariant)


export const variantRoutes = router;