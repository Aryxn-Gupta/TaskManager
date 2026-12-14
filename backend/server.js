import "dotenv/config";
import app from "./src/app.js";
import { startOverdueCron } from "./src/cron/taskStatusCron.js";

if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  console.error("Error: JWT_SECRET environment variable is required");
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  if (process.env.ENABLE_OVERDUE_CRON !== "false") {
    startOverdueCron();
  }
});
