import { Router } from "express";
import { productvariantControllers } from "./productvariant.controller";
import validateRequest from "../../middlewares/validateRequest";
import { productvariantValidation } from "./productvariant.validation";

const router = Router();

/** Create a new Productvariant */
router.post(
  "/create-productvariant",
  validateRequest(productvariantValidation.createProductvariantSchema),
  productvariantControllers.createProductvariant
);

export const productvariantRoutes = router;