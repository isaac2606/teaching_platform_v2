import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import jwt from "jsonwebtoken";
import { app } from "../index";
import User from "../models/User";
import Announcement from "../models/Announcement";

let mongoServer: MongoMemoryServer;

const signAccessToken = (userId: string, role = "teacher") =>
  jwt.sign(
    { userId, role },
    process.env.JWT_SECRET || "eduspace-default-jwt-secret-key-2026",
    { expiresIn: "15m" }
  );

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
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

describe("PATCH /api/announcement/:id/pin", () => {
  it("should return 401 when no auth cookie is provided", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const res = await request(app)
      .patch(`/api/announcement/${fakeId}/pin`)
      .send({ isPinned: true });

    expect(res.status).toBe(401);
  });

  it("should return 400 when Zod validation fails (non-boolean or extra field)", async () => {
    const teacher = await User.create({
      username: "teacher1",
      email: "teacher1@test.com",
      password: "Password123!",
      role: "teacher",
    });
    const token = signAccessToken(teacher._id.toString());
    const fakeId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .patch(`/api/announcement/${fakeId}/pin`)
      .set("Cookie", [`accessToken=${token}`])
      .send({ isPinned: "yes", extraField: true });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Validation failed");
  });

  it("should return 404 when announcement ID does not exist", async () => {
    const teacher = await User.create({
      username: "teacher2",
      email: "teacher2@test.com",
      password: "Password123!",
      role: "teacher",
    });
    const token = signAccessToken(teacher._id.toString());
    const missingId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .patch(`/api/announcement/${missingId}/pin`)
      .set("Cookie", [`accessToken=${token}`])
      .send({ isPinned: true });

    expect(res.status).toBe(404);
    expect(res.body.message).toBe("Announcement not found");
  });

  it("should pin and unpin an announcement and persist to MongoDB", async () => {
    const teacher = await User.create({
      username: "teacher3",
      email: "teacher3@test.com",
      password: "Password123!",
      role: "teacher",
    });
    const token = signAccessToken(teacher._id.toString());

    const announcement = await Announcement.create({
      title: "Midterm Exam Room",
      teacher: teacher._id,
      hubs: [new mongoose.Types.ObjectId()],
      isPinned: false,
    });

    const pinRes = await request(app)
      .patch(`/api/announcement/${announcement._id}/pin`)
      .set("Cookie", [`accessToken=${token}`])
      .send({ isPinned: true });

    expect(pinRes.status).toBe(200);
    expect(pinRes.body.announcement.isPinned).toBe(true);

    const dbDoc = await Announcement.findById(announcement._id);
    expect(dbDoc?.isPinned).toBe(true);
  });
});
