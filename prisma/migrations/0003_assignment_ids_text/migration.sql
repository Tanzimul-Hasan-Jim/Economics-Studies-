-- DropForeignKey
ALTER TABLE "assignment_submissions" DROP CONSTRAINT "assignment_submissions_assignment_id_fkey";

-- AlterTable
ALTER TABLE "assignment_submissions" ALTER COLUMN "assignment_id" SET DATA TYPE VARCHAR(120);

-- AlterTable
ALTER TABLE "assignments" DROP CONSTRAINT "assignments_pkey",
ALTER COLUMN "id" SET DATA TYPE VARCHAR(120),
ADD CONSTRAINT "assignments_pkey" PRIMARY KEY ("id");

-- AddForeignKey
ALTER TABLE "assignment_submissions" ADD CONSTRAINT "assignment_submissions_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
