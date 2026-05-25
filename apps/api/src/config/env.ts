import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

// Try to load .env from multiple possible locations:
// 1. When running via ts-node-dev: __dirname = apps/api/src/config → go up 4 levels to monorepo root
// 2. When running compiled dist:   __dirname = dist/apps/api/src/config → go up 5 levels to monorepo root
// 3. From process.cwd() in case Railway sets the working directory to the repo root
// On Railway/Vercel, env vars are injected by the platform so dotenv is a no-op fallback.
[
  path.resolve(__dirname, "../../../../.env"),
  path.resolve(__dirname, "../../../../../.env"),
  path.resolve(process.cwd(), ".env"),
].forEach((p) => dotenv.config({ path: p }));

const envSchema = z.object({
  PORT: z.string().default("4000"),
  MONGO_URI: z.string().default("mongodb://localhost:27017/vedaai"),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  GROQ_API_KEY: z.string().min(1, "GROQ_API_KEY is required"),
  CLIENT_URL: z.string().default("http://localhost:3000"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
