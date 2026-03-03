import express from "express";
import auth from "../middleware/authMiddleware.js";
import prisma from "../prismaClient.js";
import {
  createTask,
  getTasks,
  completeTask
} from "../controllers/taskController.js";

const router = express.Router();

router.post("/", auth, createTask);
router.get("/", auth, getTasks);
router.put("/:id", auth, completeTask);
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    await prisma.task.delete({
      where: { id }
    });

    res.json({ message: "Deleted" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

export default router;