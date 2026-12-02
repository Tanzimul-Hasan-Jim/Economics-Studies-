CREATE TABLE "lesson_questions" (
    "id" UUID NOT NULL,
    "course_id" VARCHAR(120) NOT NULL,
    "lesson_id" VARCHAR(120) NOT NULL,
    "lesson_title" VARCHAR(200) NOT NULL,
    "student_id" UUID NOT NULL,
    "question" VARCHAR(2000) NOT NULL,
    "answer" VARCHAR(4000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "lesson_questions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lesson_questions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "lesson_questions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "lesson_questions_expires_at_idx" ON "lesson_questions"("expires_at");
CREATE INDEX "lesson_questions_student_id_course_id_expires_at_idx" ON "lesson_questions"("student_id", "course_id", "expires_at");
CREATE INDEX "lesson_questions_course_id_lesson_id_student_id_expires_at_idx" ON "lesson_questions"("course_id", "lesson_id", "student_id", "expires_at");
