import prisma from "../config/prismaClient.js";
import {
  ALLOWED_SORT_FIELDS,
  ALLOWED_TASK_PRIORITIES,
  ALLOWED_TASK_STATUSES,
  ALLOWED_TASK_TYPES,
  parseOptionalDate,
  parsePositiveInt,
  sanitizeString
} from "../utils/validators.js";

const userPublicSelect = {
  id: true,
  name: true
};

/**
 * Creates a new task with validated fields and optional user assignment.
 */
export const createTask = async (req, res, next) => {
  try {
    const title = sanitizeString(req.body?.title);
    const description = sanitizeString(req.body?.description);
    const type = sanitizeString(req.body?.type);
    const priority = sanitizeString(req.body?.priority);

    if (!title || !description || !type || !priority) {
      return res.status(400).json({
        message: "Title, description, type, and priority are required"
      });
    }

    if (!ALLOWED_TASK_TYPES.includes(type)) {
      return res.status(400).json({
        message: `Invalid type. Allowed values: ${ALLOWED_TASK_TYPES.join(", ")}`
      });
    }

    if (!ALLOWED_TASK_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        message: `Invalid priority. Allowed values: ${ALLOWED_TASK_PRIORITIES.join(", ")}`
      });
    }

    const startDate = parseOptionalDate(req.body?.startDate);
    const endDate = parseOptionalDate(req.body?.endDate);
    if (startDate === "INVALID" || endDate === "INVALID") {
      return res.status(400).json({ message: "Invalid startDate or endDate" });
    }

    if (startDate && endDate && endDate < startDate) {
      return res
        .status(400)
        .json({ message: "endDate cannot be earlier than startDate" });
    }

    let assignedToId = null;
    if (
      req.body?.assignedToId !== undefined &&
      req.body?.assignedToId !== null &&
      req.body?.assignedToId !== ""
    ) {
      assignedToId = parsePositiveInt(req.body.assignedToId);
      if (!assignedToId) {
        return res.status(400).json({ message: "Invalid assignedToId" });
      }
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        type,
        priority,
        startDate,
        endDate,
        assignedToId
      },
      include: {
        assignedTo: { select: userPublicSelect },
        completedBy: { select: userPublicSelect }
      }
    });

    return res.status(201).json(task);
  } catch (err) {
    if (err.code === "P2003") {
      return res.status(400).json({ message: "Assigned user does not exist" });
    }
    return next(err);
  }
};

/**
 * Lists tasks with filtering, search, sorting, and pagination.
 */
export const getTasks = async (req, res, next) => {
  try {
    const {
      status,
      priority,
      type,
      search,
      startDate,
      endDate,
      page = 1,
      limit = 5,
      sortBy = "createdAt",
      order = "desc"
    } = req.query;

    const filters = {};

    if (status) {
      if (!ALLOWED_TASK_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      filters.status = status;
    }

    if (priority) {
      if (!ALLOWED_TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: "Invalid priority filter" });
      }
      filters.priority = priority;
    }

    if (type) {
      if (!ALLOWED_TASK_TYPES.includes(type)) {
        return res.status(400).json({ message: "Invalid type filter" });
      }
      filters.type = type;
    }

    const trimmedSearch = sanitizeString(search);
    if (trimmedSearch) {
      filters.OR = [
        { title: { contains: trimmedSearch, mode: "insensitive" } },
        { description: { contains: trimmedSearch, mode: "insensitive" } }
      ];
    }

    const parsedStart = parseOptionalDate(startDate);
    const parsedEnd = parseOptionalDate(endDate);
    if (parsedStart === "INVALID" || parsedEnd === "INVALID") {
      return res
        .status(400)
        .json({ message: "Invalid startDate or endDate filter" });
    }

    if (parsedStart || parsedEnd) {
      filters.startDate = {};
      if (parsedStart) filters.startDate.gte = parsedStart;
      if (parsedEnd) filters.startDate.lte = parsedEnd;
    }

    const pageNum = parsePositiveInt(page) || 1;
    const rawLimit = parsePositiveInt(limit) || 5;
    const limitNum = Math.min(rawLimit, 100);

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy)
      ? sortBy
      : "createdAt";
    const sortOrder = order === "asc" ? "asc" : "desc";

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where: filters,
        include: {
          assignedTo: { select: userPublicSelect },
          completedBy: { select: userPublicSelect }
        },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: {
          [sortField]: sortOrder
        }
      }),
      prisma.task.count({ where: filters })
    ]);

    return res.json({
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      tasks
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Marks a task as Completed and records completion metadata.
 */
export const completeTask = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await prisma.task.update({
      where: { id },
      data: {
        status: "Completed",
        completedAt: new Date(),
        completedById: req.user.id
      },
      include: {
        assignedTo: { select: userPublicSelect },
        completedBy: { select: userPublicSelect }
      }
    });

    return res.json(task);
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Task not found" });
    }
    return next(err);
  }
};

/**
 * Deletes a task by ID.
 */
export const deleteTask = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    await prisma.task.delete({
      where: { id }
    });

    return res.json({ message: "Deleted" });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ message: "Task not found" });
    }
    return next(err);
  }
};
