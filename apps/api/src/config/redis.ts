import Redis from "ioredis";
import { env } from "./env";

let redisInstance: Redis | null = null;
let redisAvailable = false;

/**
 * Resolves to the connected Redis client, or null if Redis is unreachable.
 * Awaiting this guarantees the connect/error event has already fired.
 */
export const redisReady: Promise<Redis | null> = new Promise((resolve) => {
  let settled = false;

  const settle = (client: Redis | null, available: boolean) => {
    if (settled) return;
    settled = true;
    redisInstance = client;
    redisAvailable = available;
    resolve(client);
  };

  try {
    const client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      connectTimeout: 5000,
      retryStrategy: (times) => {
        if (times >= 3) {
          console.warn("Redis unavailable after 3 attempts — falling back to direct processing.");
          settle(null, false);
          return null; // stop retrying
        }
        return Math.min(times * 200, 2000);
      },
    });

    client.on("connect", () => {
      console.log("Redis connected");
      settle(client, true);
    });

    client.on("error", (err) => {
      // Only log after we've settled (i.e. runtime errors after startup)
      if (settled) {
        redisAvailable = false;
        console.error("Redis error:", err.message);
      } else {
        console.warn("Redis connection error:", err.message);
        settle(null, false);
      }
    });
  } catch (err) {
    console.warn("Failed to initialise Redis client — falling back to direct processing.", err);
    settle(null, false);
  }
});

/** The ioredis client. Prefer awaiting redisReady for startup code. */
export const getRedis = () => redisInstance;

/** Returns true only when the Redis connection is currently healthy. */
export const isRedisAvailable = () => redisAvailable;
