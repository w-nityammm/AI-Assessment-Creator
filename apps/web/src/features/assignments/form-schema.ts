import { z } from "zod";
import { QUESTION_TYPE_OPTIONS } from "@/features/assignments/constants";

const parseToLocalMidnight = (dateStr: string): Date | null => {
  if (!dateStr) return null;

  let year: number, month: number, day: number;

  if (dateStr.includes("-")) {
    const parts = dateStr.split("-").map(Number);
    if (parts[0]! > 1000) {
      [year, month, day] = parts as [number, number, number];
    } else {
      [day, month, year] = parts as [number, number, number];
    }
  } else if (dateStr.includes("/")) {
    const parts = dateStr.split("/").map(Number);
    if (parts[2]! > 1000) {
      [day, month, year] = parts as [number, number, number];
    } else {
      [year, month, day] = parts as [number, number, number];
    }
  } else {
    const fallback = new Date(dateStr);
    if (Number.isNaN(fallback.getTime())) return null;
    fallback.setHours(0, 0, 0, 0);
    return fallback;
  }

  const result = new Date(year!, (month! - 1), day!);
  if (Number.isNaN(result.getTime())) return null;
  result.setHours(0, 0, 0, 0);
  return result;
};

export const questionTypeSchema = z.object({
  type: z
    .string()
    .min(1, "Question type is required")
    .refine(
      (value) =>
        QUESTION_TYPE_OPTIONS.includes(
          value as (typeof QUESTION_TYPE_OPTIONS)[number],
        ),
      "Select a valid question type",
    ),
  noOfQuestions: z.number().int().min(1, "Must be at least 1"),
  marks: z.number().int().min(1, "Must be at least 1"),
});

export const assignmentCreateSchema = z.object({
  title: z.string().trim().min(1, "Assignment title is required"),
  dueDate: z
    .string()
    .min(1, "Due date is required")
    .refine(
      (value) => parseToLocalMidnight(value) !== null,
      "Invalid date format",
    )
    .refine((value) => {
      const targetDate = parseToLocalMidnight(value);
      if (!targetDate) return false;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      return targetDate >= today;
    }, "Due date cannot be in the past")
    .transform((value) => {
      const targetDate = parseToLocalMidnight(value);
      return targetDate ? targetDate.toISOString() : value;
    }),
  questionTypes: z
    .array(questionTypeSchema)
    .min(1, "Add at least one question type"),
  additionalInstructions: z.string().trim().optional().default(""),
  fileUrl: z.string().optional().default(""),
});

export type AssignmentCreateFormInput = z.input<typeof assignmentCreateSchema>;
export type AssignmentCreateFormValues = z.output<
  typeof assignmentCreateSchema
>;
