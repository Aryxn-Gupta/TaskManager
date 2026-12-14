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

const taskInclude = {
  assignedTo: { select: userPublicSelect },
  completedBy: { select: userPublicSelect },
  createdBy: { select: userPublicSelect }
};

function withIsOwner(task, userId) {
  return {
    ...task,
    isOwner: task.createdById === userId
  };
}

/**
 * Creates a new task with validated fields and optional user assignment.
 */
export const createTask = async (req, res, next) => {
  try {
    const title = sanitizeString(req.body?.title);
    const description = sanitizeString(req.body?.description);
    const type = sanitizeString(req.body?.type);
    const priority = sanitizeString(req.body?.priority);

    if (!title || !type || !priority) {
      return res.status(400).json({
        message: "Title, type, and priority are required"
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

      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId },
        select: { id: true }
      });
      if (!assignee) {
        return res.status(400).json({ message: "Assigned user does not exist" });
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
        assignedToId,
        createdById: req.user.id
      },
      include: taskInclude
    });

    return res.status(201).json(withIsOwner(task, req.user.id));
  } catch (err) {
    if (err.code === "P2003") {
      return res.status(400).json({ message: "Assigned user does not exist" });
    }
    return next(err);
  }
};

/**
 * Lists tasks visible to the authenticated user (created by or assigned to them)
 * with filtering, search, sorting, and pagination.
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

    const andFilters = [
      {
        OR: [
          { createdById: req.user.id },
          { assignedToId: req.user.id }
        ]
      }
    ];

    if (status) {
      if (!ALLOWED_TASK_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      andFilters.push({ status });
    }

    if (priority) {
      if (!ALLOWED_TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({ message: "Invalid priority filter" });
      }
      andFilters.push({ priority });
    }

    if (type) {
      if (!ALLOWED_TASK_TYPES.includes(type)) {
        return res.status(400).json({ message: "Invalid type filter" });
      }
      andFilters.push({ type });
    }

    const trimmedSearch = sanitizeString(search);
    if (trimmedSearch) {
      andFilters.push({
        OR: [
          { title: { contains: trimmedSearch, mode: "insensitive" } },
          { description: { contains: trimmedSearch, mode: "insensitive" } }
        ]
      });
    }

    const parsedStart = parseOptionalDate(startDate);
    const parsedEnd = parseOptionalDate(endDate);
    if (parsedStart === "INVALID" || parsedEnd === "INVALID") {
      return res
        .status(400)
        .json({ message: "Invalid startDate or endDate filter" });
    }

    if (parsedStart || parsedEnd) {
      const startDateRange = {};
      if (parsedStart) startDateRange.gte = parsedStart;
      if (parsedEnd) startDateRange.lte = parsedEnd;
      andFilters.push({ startDate: startDateRange });
    }

    const where = { AND: andFilters };

    const pageNum = parsePositiveInt(page) || 1;
    const rawLimit = parsePositiveInt(limit) || 5;
    const limitNum = Math.min(rawLimit, 50);

    const sortField = ALLOWED_SORT_FIELDS.includes(sortBy)
      ? sortBy
      : "createdAt";
    const sortOrder = order === "asc" ? "asc" : "desc";

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: taskInclude,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: [{ [sortField]: sortOrder }, { id: "desc" }]
      }),
      prisma.task.count({ where })
    ]);

    return res.json({
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      tasks: tasks.map((t) => withIsOwner(t, req.user.id))
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * Marks a task as Completed if the user is the creator or assignee.
 * Returns the task unchanged if it is already Completed.
 */
export const completeTask = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const existing = await prisma.task.findUnique({
      where: { id },
      include: taskInclude
    });

    if (!existing) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (
      existing.createdById !== req.user.id &&
      existing.assignedToId !== req.user.id
    ) {
      return res
        .status(403)
        .json({ message: "Not authorized to complete this task" });
    }

    if (existing.status === "Completed") {
      return res.json(withIsOwner(existing, req.user.id));
    }

    const updated = await prisma.task.update({
      where: { id },
      data: {
        status: "Completed",
        completedAt: new Date(),
        completedById: req.user.id
      },
      include: taskInclude
    });

    return res.json(withIsOwner(updated, req.user.id));
  } catch (err) {
    return next(err);
  }
};

/**
 * Deletes a task by ID. Only the task creator may delete it.
 */
export const deleteTask = async (req, res, next) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const existing = await prisma.task.findUnique({
      where: { id },
      select: { id: true, createdById: true }
    });

    if (!existing) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (existing.createdById !== req.user.id) {
      return res
        .status(403)
        .json({ message: "Only the task creator can delete this task" });
    }

    await prisma.task.delete({
      where: { id }
    });

    return res.json({ message: "Deleted" });
  } catch (err) {
    return next(err);
  }
};
