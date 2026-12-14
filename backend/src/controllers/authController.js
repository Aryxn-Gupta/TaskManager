import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import prisma from "../config/prismaClient.js";
import { env } from "../config/env.js";
import { isValidEmail, sanitizeString } from "../utils/validators.js";

/**
 * Registers a new user after validating input and checking for duplicate email.
 */
export const register = async (req, res, next) => {
  try {
    const name = sanitizeString(req.body?.name);
    const email = sanitizeString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ message: "Name, email, and password are required" });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    if (password.length < 8) {
      return res
        .status(400)
        .json({ message: "Password must be at least 8 characters long" });
    }

    const existing = await prisma.user.findUnique({
      where: { email }
    });

    if (existing) {
      return res.status(409).json({ message: "Email already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.user.create({
      data: { name, email, password: hashedPassword }
    });

    return res.status(201).json({ message: "User registered successfully" });
  } catch (err) {
    return next(err);
  }
};

/**
 * Authenticates a user and returns a signed JWT token.
 */
export const login = async (req, res, next) => {
  try {
    const email = sanitizeString(req.body?.email).toLowerCase();
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ id: user.id }, env.jwtSecret, {
      expiresIn: env.jwtExpiresIn
    });

    return res.json({ token });
  } catch (err) {
    return next(err);
  }
};

/**
 * Returns public user identifiers and names for task assignment.
 */
export const listUsers = async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" }
    });

    return res.json(users);
  } catch (err) {
    return next(err);
  }
};

export const getUsers = listUsers;
