import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import jwt from "jsonwebtoken";
import { app } from "../index";
import User from "../models/User";
import Hub from "../models/Hub";
import Membership from "../models/Membership";
import Assignment from "../models/Assignment";
import Submission from "../models/submission";

let mongoServer: MongoMemoryServer;

const signAccessToken = (userId: string, role: string) =>
  jwt.sign(
    { userId, role },
    process.env.JWT_SECRET || "eduspace-default-jwt-secret-key-2026",
    { expiresIn: "15m" }
  );

async function seedAssignmentFixture() {
  const teacher = await User.create({
    username: "prof_ali",
    email: "ali@test.com",
    password: "Password123!",
    role: "teacher",
  });
  const student = await User.create({
    username: "student_sara",
    email: "sara@test.com",
    password: "Password123!",
    role: "student",
  });
  const outsider = await User.create({
    username: "outsider_omar",
    email: "omar@test.com",
    password: "Password123!",
    role: "student",
  });

  const hub = await Hub.create({
    title: "Algorithms 101",
    teacher: teacher._id,
    students: [student._id],
    inviteToken: `inv-${Date.now()}-a`,
  });

  await Membership.create([
    { user: teacher._id, hub: hub._id, role: "owner", status: "active" },
    { user: student._id, hub: hub._id, role: "student", status: "active" },
  ]);

  const assignment = await Assignment.create({
    title: "Homework 1: Recursion",
    description: "Solve 3 recursion exercises",
    dueDate: new Date(Date.now() + 86400000),
    totalPoints: 100,
    type: "homework",
    hub: hub._id,
    teacher: teacher._id,
  });

  return {
    teacher,
    student,
    outsider,
    hub,
    assignment,
    teacherToken: signAccessToken(teacher._id.toString(), "teacher"),
    studentToken: signAccessToken(student._id.toString(), "student"),
    outsiderToken: signAccessToken(outsider._id.toString(), "student"),
  };
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Submission.init();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key]?.deleteMany({});
  }
});

describe("Assignment Submissions & Grading Integration Tests", () => {
  it("returns 401 when submitting without an auth cookie", async () => {
    const { assignment } = await seedAssignmentFixture();
    const res = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .send({ content: "My solution" });

    expect(res.status).toBe(401);
  });

  it("returns 403 when an unenrolled outsider tries to submit", async () => {
    const { assignment, outsiderToken } = await seedAssignmentFixture();
    const res = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${outsiderToken}`])
      .send({ content: "Sneaky submission" });

    expect(res.status).toBe(403);
  });

  it("returns 400 when Zod blocks empty submission or unexpected fields", async () => {
    const { assignment, studentToken } = await seedAssignmentFixture();

    const emptyRes = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({});
    expect(emptyRes.status).toBe(400);

    const extraRes = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({ content: "Valid", grade: 100 });
    expect(extraRes.status).toBe(400);
  });

  it("allows an enrolled student to submit (201) and update before grading (200)", async () => {
    const { assignment, studentToken } = await seedAssignmentFixture();

    const createRes = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({ content: "Draft 1 answer" });

    expect(createRes.status).toBe(201);
    expect(createRes.body.submission.status).toBe("submitted");

    const updateRes = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({ content: "Final answer v2" });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.submission.content).toBe("Final answer v2");
  });

  it("blocks a student from listing all submissions or grading (403)", async () => {
    const { assignment, studentToken, student } = await seedAssignmentFixture();
    const sub = await Submission.create({
      assignment: assignment._id,
      student: student._id,
      content: "Test",
    });

    const listRes = await request(app)
      .get(`/api/assignment/${assignment._id}/submissions`)
      .set("Cookie", [`accessToken=${studentToken}`]);
    expect(listRes.status).toBe(403);

    const gradeRes = await request(app)
      .patch(`/api/assignment/${assignment._id}/submissions/${sub._id}/grade`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({ grade: 100 });
    expect(gradeRes.status).toBe(403);
  });

  it("allows hub teacher to grade, enforces totalPoints max, and blocks resubmit after grading (409)", async () => {
    const { assignment, student, teacherToken, studentToken } = await seedAssignmentFixture();
    const sub = await Submission.create({
      assignment: assignment._id,
      student: student._id,
      content: "Student solution",
    });

    const tooHighRes = await request(app)
      .patch(`/api/assignment/${assignment._id}/submissions/${sub._id}/grade`)
      .set("Cookie", [`accessToken=${teacherToken}`])
      .send({ grade: 150 });
    expect(tooHighRes.status).toBe(400);

    const gradeRes = await request(app)
      .patch(`/api/assignment/${assignment._id}/submissions/${sub._id}/grade`)
      .set("Cookie", [`accessToken=${teacherToken}`])
      .send({ grade: 92, feedback: "Clean base case!" });

    expect(gradeRes.status).toBe(200);
    expect(gradeRes.body.submission.grade).toBe(92);
    expect(gradeRes.body.submission.status).toBe("graded");

    const myRes = await request(app)
      .get(`/api/assignment/${assignment._id}/my-submission`)
      .set("Cookie", [`accessToken=${studentToken}`]);
    expect(myRes.status).toBe(200);
    expect(myRes.body.grade).toBe(92);

    const resubmitRes = await request(app)
      .post(`/api/assignment/${assignment._id}/submit`)
      .set("Cookie", [`accessToken=${studentToken}`])
      .send({ content: "Trying to change after grade" });
    expect(resubmitRes.status).toBe(409);
  });

  it("blocks cross-hub BOLA when teacher uses own assignmentId to grade another hub submission", async () => {
    const { teacherToken, assignment: hubAAssignment } = await seedAssignmentFixture();

    const otherTeacher = await User.create({
      username: "other_prof",
      email: "other@test.com",
      password: "Password123!",
      role: "teacher",
    });
    const otherStudent = await User.create({
      username: "other_stu",
      email: "otherstu@test.com",
      password: "Password123!",
      role: "student",
    });
    const hubB = await Hub.create({
      title: "Physics",
      teacher: otherTeacher._id,
      inviteToken: `inv-${Date.now()}-b`,
    });
    const hubBAssignment = await Assignment.create({
      title: "Lab 1",
      dueDate: new Date(Date.now() + 86400000),
      totalPoints: 100,
      type: "homework",
      hub: hubB._id,
      teacher: otherTeacher._id,
    });
    const hubBSub = await Submission.create({
      assignment: hubBAssignment._id,
      student: otherStudent._id,
      content: "Hub B secret answer",
    });

    const bolaRes = await request(app)
      .patch(`/api/assignment/${hubAAssignment._id}/submissions/${hubBSub._id}/grade`)
      .set("Cookie", [`accessToken=${teacherToken}`])
      .send({ grade: 0, feedback: "Tampered" });

    expect(bolaRes.status).toBe(404);
  });
});
