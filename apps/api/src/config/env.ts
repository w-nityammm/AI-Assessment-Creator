import dotenv from "dotenv";
import path from "path";
import { z } from "zod";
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
  GROQ_MODEL: z.string().default("llama-3.1-8b-instant"),
  CLIENT_URL: z.string().default("http://localhost:3000"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("❌ Invalid environment variables:");
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
