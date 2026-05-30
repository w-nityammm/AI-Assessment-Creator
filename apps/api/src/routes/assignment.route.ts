import { Router, Request, Response } from "express";
import { Assignment } from "../models/Assignment";
import { asyncHandler } from "../middlewares/asyncHandler";
import { generatePaper } from "../services/ai.service";
import { io } from "../index";

const router = Router();

// POST /api/assignments — create + queue job
router.post(
  "/",
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const {
      title,
      dueDate,
      questionTypes,
      additionalInstructions,
      fileUrl,
      paperMeta,
    } = req.body;

    const assignment = await Assignment.create({
      title,
      dueDate,
      questionTypes,
      additionalInstructions,
      fileUrl,
      paperMeta,
    });

    // Lazy import so Redis queue is not touched on GET requests
    const { addGenerationJob } = await import("../queues/assignmentQueue");
    const queued = await addGenerationJob(assignment._id.toString());

    if (!queued) {
      // Redis unavailable — process synchronously as a fallback
      res.status(201).json(assignment);
      try {
        await Assignment.findByIdAndUpdate(assignment._id, { status: "processing" });
        io.to(assignment._id.toString()).emit("job:status", { status: "processing" });

        const result = await generatePaper(assignment);

        await Assignment.findByIdAndUpdate(assignment._id, { status: "done", result });
        io.to(assignment._id.toString()).emit("job:status", { status: "done", result });
      } catch (err) {
        console.error("Sync fallback processing failed:", err);
        await Assignment.findByIdAndUpdate(assignment._id, { status: "failed" });
        io.to(assignment._id.toString()).emit("job:status", { status: "failed" });
      }
      return;
    }

    res.status(201).json(assignment);
  }),
);

// GET /api/assignments — list all, exclude result field
router.get(
  "/",
  asyncHandler(async (_req: Request, res: Response): Promise<void> => {
    const assignments = await Assignment.find()
      .select("-result")
      .sort({ createdAt: -1 });
    res.json(assignments);
  }),
);

// GET /api/assignments/:id — single with result
router.get(
  "/:id",
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      res.status(404).json({ success: false, message: "Assignment not found" });
      return;
    }
    res.json(assignment);
  }),
);

// DELETE /api/assignments/:id
router.delete(
  "/:id",
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    await Assignment.findByIdAndDelete(req.params.id);
    res.status(204).send();
  }),
);

// POST /api/assignments/:id/regenerate
router.post(
  "/:id/regenerate",
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const assignment = await Assignment.findByIdAndUpdate(
      req.params.id,
      { status: "pending", result: null },
      { new: true },
    );

    if (!assignment) {
      res.status(404).json({ success: false, message: "Assignment not found" });
      return;
    }

    const { addGenerationJob } = await import("../queues/assignmentQueue");
    const queued = await addGenerationJob(assignment._id.toString());

    if (!queued) {
      // Redis unavailable — process synchronously as a fallback
      res.json(assignment);
      try {
        await Assignment.findByIdAndUpdate(assignment._id, { status: "processing" });
        io.to(assignment._id.toString()).emit("job:status", { status: "processing" });

        const result = await generatePaper(assignment);

        await Assignment.findByIdAndUpdate(assignment._id, { status: "done", result });
        io.to(assignment._id.toString()).emit("job:status", { status: "done", result });
      } catch (err) {
        console.error("Sync fallback regeneration failed:", err);
        await Assignment.findByIdAndUpdate(assignment._id, { status: "failed" });
        io.to(assignment._id.toString()).emit("job:status", { status: "failed" });
      }
      return;
    }

    res.json(assignment);
  }),
);

export default router;
