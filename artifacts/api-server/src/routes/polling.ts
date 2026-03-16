import { Router, type IRouter } from "express";
import { pollTenders } from "../lib/poller";
import { TriggerPollResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/poll", async (_req, res): Promise<void> => {
  try {
    const result = await pollTenders();
    res.json(
      TriggerPollResponse.parse({
        success: true,
        newTenders: result.newTenders,
        updatedTenders: result.updatedTenders,
        message: result.message,
      })
    );
  } catch (err) {
    res.status(500).json(
      TriggerPollResponse.parse({
        success: false,
        newTenders: 0,
        updatedTenders: 0,
        message: `Poll failed: ${String(err)}`,
      })
    );
  }
});

export default router;
