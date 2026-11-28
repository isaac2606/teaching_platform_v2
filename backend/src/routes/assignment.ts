import express from "express";
const router = express.Router();

import verifyToken from "../middleware/verifyToken";
import authorize from "../middleware/requireHubRole";
import { resolveHubFromAssignment } from "../middleware/resolvers";
import upload from "../middleware/upload";
import { 
    createAssignment,
    getAssignmentsByHub,
    getAssignmentById
} from "../controllers/assignmentController";
import {
    submitAssignment,
    getAssignmentSubmissions,
    getMySubmission,
    gradeSubmission,
} from "../controllers/submissionController";

// create an assignment
router.post("/create", verifyToken, upload.single("image"), authorize("owner", "co_teacher"), createAssignment);

// get all assignments for a specific hub
router.get("/hub/:hubId", verifyToken, authorize("owner", "co_teacher", "student"), getAssignmentsByHub);

// get a specific assignment by ID
router.get("/:id", verifyToken, resolveHubFromAssignment, authorize("owner", "co_teacher", "student"), getAssignmentById);

// submit or update student submission for an assignment
router.post("/:id/submit", verifyToken, resolveHubFromAssignment, authorize("student"), submitAssignment);

// get current student's submission for an assignment
router.get("/:id/my-submission", verifyToken, resolveHubFromAssignment, authorize("owner", "co_teacher", "student"), getMySubmission);

// list all submissions for an assignment (teachers only)
router.get("/:id/submissions", verifyToken, resolveHubFromAssignment, authorize("owner", "co_teacher"), getAssignmentSubmissions);

// grade a submission (teachers only)
router.patch("/:id/submissions/:submissionId/grade", verifyToken, resolveHubFromAssignment, authorize("owner", "co_teacher"), gradeSubmission);

export default router;
