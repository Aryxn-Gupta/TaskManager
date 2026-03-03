import prisma from "../prismaClient.js";

export const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      type,
      priority,
      startDate,
      endDate,
      assignedToId
    } = req.body;

    const task = await prisma.task.create({
      data: {
        title,
        description,
        type,
        priority,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        assignedToId: assignedToId ? Number(assignedToId) : null
      }
    });

    res.json(task);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};


export const getTasks = async (req, res) => {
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

    if (status) filters.status = status;
    if (priority) filters.priority = priority;
    if (type) filters.type = type;

    if (search) {
      filters.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } }
      ];
    }

    if (startDate || endDate) {
      filters.startDate = {};
      if (startDate) filters.startDate.gte = new Date(startDate);
      if (endDate) filters.startDate.lte = new Date(endDate);
    }

   const allowedSortFields = ["createdAt", "priority", "status", "startDate", "endDate"];

let sortField = "createdAt";
let sortOrder = "desc";

if (allowedSortFields.includes(sortBy)) {
  sortField = sortBy;
}

if (order === "asc") {
  sortOrder = "asc";
}

const tasks = await prisma.task.findMany({
  where: filters,
  include: {
    assignedTo: true,
    completedBy: true
  },
  skip: (Number(page) - 1) * Number(limit),
  take: Number(limit),
  orderBy: {
    [sortField]: sortOrder
  }
});

    const total = await prisma.task.count({ where: filters });

    res.json({
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
      tasks
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};


export const completeTask = async (req, res) => {
  try {
    const id = Number(req.params.id);

    const task = await prisma.task.update({
      where: { id },
      data: {
        status: "Completed",
        completedAt: new Date(),
        completedById: req.user.id
      }
    });

    res.json(task);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};