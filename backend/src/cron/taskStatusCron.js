import cron from "node-cron";
import prisma from "../config/prismaClient.js";

/**
 * Marks all Pending tasks whose endDate is older than 24 hours before `now` as Overdue.
 * Returns the number of updated tasks.
 */
export async function markOverdueTasks(now = new Date()) {
  const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const result = await prisma.task.updateMany({
    where: {
      status: "Pending",
      endDate: {
        lt: cutoff
      }
    },
    data: {
      status: "Overdue"
    }
  });

  return result.count;
}

/**
 * Starts the recurring cron job (every minute) to update overdue tasks.
 */
export function startOverdueCron() {
  return cron.schedule("* * * * *", async () => {
    try {
      const count = await markOverdueTasks();
      if (count > 0) {
        console.log(`Marked ${count} task(s) as Overdue`);
      }
    } catch (err) {
      console.error("Cron error:", err);
    }
  });
}

export const startTaskStatusCron = startOverdueCron;
