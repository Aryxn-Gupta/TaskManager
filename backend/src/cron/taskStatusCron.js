import cron from "node-cron";
import prisma from "../config/prismaClient.js";

/**
 * Marks all Pending tasks whose endDate is in the past as Overdue.
 */
export async function markOverdueTasks(now = new Date()) {
  return prisma.task.updateMany({
    where: {
      status: "Pending",
      endDate: {
        lt: now
      }
    },
    data: {
      status: "Overdue"
    }
  });
}

/**
 * Starts the recurring cron job (every minute) to update overdue tasks.
 */
export function startTaskStatusCron() {
  return cron.schedule("* * * * *", async () => {
    try {
      await markOverdueTasks();
    } catch (err) {
      console.error("Cron error:", err);
    }
  });
}
