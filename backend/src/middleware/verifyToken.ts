import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { AuthUser } from "../types";

const verifyToken = (req: Request, res: Response, next: NextFunction) => {
  // Read the token from the HttpOnly cookie instead of the Authorization header
  const token = req.cookies?.accessToken;
  
  if (!token) {
    return res.status(401).json({ message: "Not authenticated. No token provided." });
  }
  const secret = process.env.JWT_SECRET
  if (!secret){
    throw new Error("JWT_SECRET env var is not defined")
  }
  try {
    const decoded = jwt.verify(token,secret) as AuthUser;
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ message: "Token is invalid or expired" });
  }
};



export default verifyToken;