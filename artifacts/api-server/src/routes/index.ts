import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tendersRouter from "./tenders";
import keywordsRouter from "./keywords";
import pollingRouter from "./polling";
import bidsRouter from "./bids";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tendersRouter);
router.use(keywordsRouter);
router.use(pollingRouter);
router.use(bidsRouter);

export default router;
