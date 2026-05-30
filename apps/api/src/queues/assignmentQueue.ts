import { Queue } from "bullmq";
import { getRedis, isRedisAvailable } from "../config/redis";

let assignmentQueue: Queue | null = null;

// Only initialise the queue when Redis is actually reachable
if (getRedis() && isRedisAvailable()) {
  assignmentQueue = new Queue("assignments", {
    connection: getRedis()!,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 1000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  });
}

/**
 * Enqueue an assignment generation job.
 * Returns `true` when the job was queued successfully,
 * `false` when Redis is unavailable (caller should fall back to sync processing).
 */
export const addGenerationJob = async (assignmentId: string): Promise<boolean> => {
  // Re-check availability at call time — Redis may have recovered or failed after startup
  if (!assignmentQueue || !getRedis() || !isRedisAvailable()) {
    console.warn(`Redis unavailable — skipping queue for assignment ${assignmentId}`);
    return false;
  }
  try {
    await assignmentQueue.add("generate", { assignmentId });
    return true;
  } catch (err) {
    console.error("Failed to enqueue job, will fall back to direct processing:", err);
    return false;
  }
};
