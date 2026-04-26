import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { config } from "../config.js";

function signToken(userId) {
  return jwt.sign({ id: userId }, config.jwtSecret, {
    expiresIn: "7d",
  });
}

function userResponse(user) {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
}

export async function signup(request, response, next) {
  try {
    const { username, email, password, confirmPassword } = request.body ?? {};

    if (!username?.trim() || !email?.trim() || !password || !confirmPassword) {
      const error = new Error("All fields are required.");
      error.statusCode = 400;
      error.code = "MISSING_FIELDS";
      throw error;
    }

    if (password !== confirmPassword) {
      const error = new Error("Passwords do not match.");
      error.statusCode = 400;
      error.code = "PASSWORD_MISMATCH";
      throw error;
    }

    if (password.length < 6) {
      const error = new Error("Password must be at least 6 characters.");
      error.statusCode = 400;
      error.code = "WEAK_PASSWORD";
      throw error;
    }

    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username }],
    });

    if (existingUser) {
      const field = existingUser.email === email.toLowerCase() ? "Email" : "Username";
      const error = new Error(`${field} is already in use.`);
      error.statusCode = 409;
      error.code = "ALREADY_EXISTS";
      throw error;
    }

    const user = await User.create({ username, email, password });
    const token = signToken(user._id);

    response.status(201).json({ token, user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function login(request, response, next) {
  try {
    const { email, password } = request.body ?? {};

    if (!email?.trim() || !password) {
      const error = new Error("Email and password are required.");
      error.statusCode = 400;
      error.code = "MISSING_FIELDS";
      throw error;
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      error.code = "INVALID_CREDENTIALS";
      throw error;
    }

    const passwordMatch = await user.comparePassword(password);

    if (!passwordMatch) {
      const error = new Error("Invalid email or password.");
      error.statusCode = 401;
      error.code = "INVALID_CREDENTIALS";
      throw error;
    }

    const token = signToken(user._id);

    response.json({ token, user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function getMe(request, response, next) {
  try {
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      const error = new Error("Authentication token is missing.");
      error.statusCode = 401;
      error.code = "UNAUTHORIZED";
      throw error;
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      const error = new Error("User not found.");
      error.statusCode = 404;
      error.code = "NOT_FOUND";
      throw error;
    }

    response.json({ user: userResponse(user) });
  } catch (jwtError) {
    if (jwtError.name === "JsonWebTokenError" || jwtError.name === "TokenExpiredError") {
      const error = new Error("Invalid or expired token.");
      error.statusCode = 401;
      error.code = "INVALID_TOKEN";
      next(error);
    } else {
      next(jwtError);
    }
  }
}
