import { Request, Response } from "express";
import mongoose from "mongoose";
import Assignment from "../models/Assignment";
import Submission from "../models/submission";
import { SubmitAssignmentSchema, GradeSubmissionSchema } from "../schemas/submissionSchemas";

interface AuthRequest extends Request {
  user?: {
    userId: string;
    role?: string;
  };
}

/**
 * Student submits or updates their own ungraded assignment submission.
 */
export const submitAssignment = async (req: AuthRequest, res: Response) => {
  try {
    const assignmentId = req.params.id as string;
    const studentId = req.user?.userId;

    if (!studentId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const parsed = SubmitAssignmentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
        formErrors: parsed.error.flatten().formErrors,
      });
    }

    const { content, attachments } = parsed.data;
    const existing = await Submission.findOne({ assignment: assignmentId, student: studentId });

    if (existing) {
      if (existing.status === "graded") {
        return res.status(409).json({
          message: "Cannot resubmit an already graded assignment",
        });
      }

      if (content !== undefined) existing.content = content;
      if (attachments !== undefined) existing.attachments = attachments;
      existing.status = "submitted";
      await existing.save();

      return res.status(200).json({
        message: "Submission updated successfully",
        submission: existing,
      });
    }

    const submission = await Submission.create({
      assignment: assignmentId,
      student: studentId,
      content,
      attachments: attachments ?? [],
      status: "submitted",
    });

    return res.status(201).json({
      message: "Assignment submitted successfully",
      submission,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "An unknown error occurred",
    });
  }
};

/**
 * Teacher / Co-Teacher lists all submissions for a specific assignment.
 */
export const getAssignmentSubmissions = async (req: Request, res: Response) => {
  try {
    const assignmentId = req.params.id as string;
    const submissions = await Submission.find({ assignment: assignmentId })
      .populate("student", "username email")
      .sort({ createdAt: -1 });

    return res.status(200).json(submissions);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "An unknown error occurred",
    });
  }
};

/**
 * Student fetches their own submission (with grade & feedback) for an assignment.
 */
export const getMySubmission = async (req: AuthRequest, res: Response) => {
  try {
    const assignmentId = req.params.id as string;
    const studentId = req.user?.userId;

    if (!studentId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const submission = await Submission.findOne({
      assignment: assignmentId,
      student: studentId,
    });

    if (!submission) {
      return res.status(404).json({ message: "No submission found for this assignment" });
    }

    return res.status(200).json(submission);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "An unknown error occurred",
    });
  }
};

/**
 * Teacher / Co-Teacher grades a student's submission.
 * Scoped by both submissionId AND parent assignmentId to prevent cross-hub BOLA.
 */
export const gradeSubmission = async (req: Request, res: Response) => {
  try {
    const assignmentId = req.params.id as string;
    const submissionId = req.params.submissionId as string;

    if (!mongoose.Types.ObjectId.isValid(submissionId)) {
      return res.status(400).json({ message: "Invalid submission ID" });
    }

    const parsed = GradeSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Validation failed",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    const assignment = await Assignment.findById(assignmentId).select("totalPoints");
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" });
    }

    const { grade, feedback, status } = parsed.data;
    if (grade > assignment.totalPoints) {
      return res.status(400).json({
        message: `Grade cannot exceed assignment totalPoints (${assignment.totalPoints})`,
      });
    }

    const submission = await Submission.findOneAndUpdate(
      { _id: submissionId, assignment: assignmentId },
      {
        grade,
        ...(feedback !== undefined ? { feedback } : {}),
        status,
      },
      { new: true }
    );

    if (!submission) {
      return res.status(404).json({ message: "Submission not found for this assignment" });
    }

    return res.status(200).json({
      message: "Submission graded successfully",
      submission,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "An unknown error occurred",
    });
  }
};
