import { Router } from "express";
import { metaControllers } from "./meta.controller";

const router = Router();

router.post("/events", metaControllers.sendEvent);

export const metaRoutes = router;
