import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tendersRouter from "./tenders";
import keywordsRouter from "./keywords";
import pollingRouter from "./polling";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tendersRouter);
router.use(keywordsRouter);
router.use(pollingRouter);

export default router;
