import { Router, Request, Response } from "express";
import multer from "multer";
import { asyncHandler } from "../middlewares/asyncHandler";

const router = Router();

// Simple memory storage — file is not persisted anywhere for now
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/jpg"];
    allowed.includes(file.mimetype)
      ? cb(null, true)
      : cb(new Error("Only PDF and images are allowed"));
  },
});

router.post(
  "/upload",
  upload.single("file"),
  asyncHandler(async (req: Request, res: Response): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ success: false, message: "No file uploaded" });
      return;
    }

    // Return a placeholder URL since we're not using Cloudinary
    res.status(201).json({ fileUrl: `uploaded://${req.file.originalname}` });
  }),
);

export default router;
