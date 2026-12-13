export interface AuthUser {
  userId: string;
  email?: string;
  username?: string;
  role?: "student" | "teacher" | "admin";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}
export {};
