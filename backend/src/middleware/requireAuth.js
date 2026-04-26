import jwt from "jsonwebtoken";
import { config } from "../config.js";

export function requireAuth(request, response, next) {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return response.status(401).json({
      error: "Authentication required. Please log in.",
      code: "UNAUTHORIZED",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    request.userId = decoded.id;
    next();
  } catch {
    return response.status(401).json({
      error: "Invalid or expired session. Please log in again.",
      code: "INVALID_TOKEN",
    });
  }
}
