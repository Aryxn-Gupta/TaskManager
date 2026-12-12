import { env } from "./src/config/env.js";
import { createApp } from "./src/app.js";
import { startTaskStatusCron } from "./src/cron/taskStatusCron.js";

const app = createApp();

if (env.enableOverdueCron) {
  startTaskStatusCron();
}

app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});
