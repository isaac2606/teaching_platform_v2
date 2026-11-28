import { z } from "zod";

export const SubmitAssignmentSchema = z
  .object({
    content: z.string().trim().min(1, "Submission text cannot be empty").max(5000).optional(),
    attachments: z.array(z.string().url("Attachment must be a valid URL")).max(5).optional(),
  })
  .strict()
  .refine(
    (data) => Boolean(data.content || (data.attachments && data.attachments.length > 0)),
    { message: "Submission must include text content or at least one attachment" }
  );

export const GradeSubmissionSchema = z
  .object({
    grade: z.number().min(0, "Grade cannot be negative"),
    feedback: z.string().trim().max(2000).optional(),
    status: z.enum(["graded", "returned"]).optional().default("graded"),
  })
  .strict();
