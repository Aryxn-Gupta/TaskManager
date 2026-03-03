import cron from "node-cron";
import prisma from "../prismaClient.js";

cron.schedule("* * * * *", async () => {
  console.log("Checking overdue tasks...");

  try {
    const now = new Date();

    await prisma.task.updateMany({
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

  } catch (err) {
    console.log("Cron error:", err);
  }
});