import "./config/env";
import { env } from "./config/env";
import express, { Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import { connectDB } from "./config/db";
import { redisReady } from "./config/redis";
import assignmentRoutes from "./routes/assignment.route";
import uploadRoutes from "./routes/upload.route";
import pdfRoutes from "./routes/pdf.route";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();
const httpServer = createServer(app);

export const io = new Server(httpServer, {
  cors: { origin: env.CLIENT_URL, methods: ["GET", "POST"] },
});

app.use(cors({ origin: env.CLIENT_URL }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/assignments", assignmentRoutes);
app.use("/api/assignments", pdfRoutes);
app.use("/api", uploadRoutes);

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

io.on("connection", (socket) => {
  socket.on("join", (assignmentId: string) => {
    socket.join(assignmentId);
  });
});

app.use(errorHandler);

// Worker is imported inside start() after redisReady resolves (see below)

const start = async () => {
  await connectDB();

  // Wait for Redis to connect (or confirm it is unreachable) before starting the worker.
  // This prevents the race condition where the worker checks isRedisAvailable() = false
  // even though the Redis connect event fires milliseconds later.
  await redisReady;
  await import("./queues/assignmentWorker");

  httpServer.listen(parseInt(env.PORT, 10), "0.0.0.0", () => {
    console.log(`Server running on port ${env.PORT}`);
  });
};

void start();

export default app;
