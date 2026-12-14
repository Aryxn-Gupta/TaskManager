import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

/**
 * Verifies the Bearer JWT token and attaches decoded user payload to req.user.
 */
const authMiddleware = (req, res, next) => {
  const header = req.headers.authorization;
  const parts = typeof header === "string" ? header.split(" ") : [];

  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return res
      .status(401)
      .json({ message: "No token or invalid authorization format" });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || env.jwtSecret);
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

export default authMiddleware;
