ALTER TABLE "Task" ADD COLUMN "createdById" INTEGER;
UPDATE "Task" SET "createdById" = "assignedToId" WHERE "assignedToId" IS NOT NULL;
ALTER TABLE "Task" ADD CONSTRAINT "Task_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
