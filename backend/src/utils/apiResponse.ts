import { Response } from "express";

/**
 * Discriminated union for consistent API responses.
 * Checking `res.ok` narrows the type to either `data: T` or `error: string`.
 */
export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function sendSuccess<T>(res: Response, status: number, data: T): Response<ApiResponse<T>> {
  return res.status(status).json({ ok: true, data });
}

export function sendError(res: Response, status: number, error: string): Response<ApiResponse<never>> {
  return res.status(status).json({ ok: false, error });
}

/**
 * Constrained generic helper: accepts any document/object that has an `_id`
 * and safely returns its string representation.
 */
export function toIdString<T extends { _id: { toString(): string } }>(doc: T): string {
  return doc._id.toString();
}
