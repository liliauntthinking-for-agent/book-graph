-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AnalysisTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT NOT NULL,
    "totalChapters" INTEGER NOT NULL DEFAULT 0,
    "analyzedChapters" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_AnalysisTask" ("analyzedChapters", "bookId", "createdAt", "error", "id", "message", "progress", "status", "title", "totalChapters") SELECT "analyzedChapters", "bookId", "createdAt", "error", "id", "message", "progress", "status", "title", "totalChapters" FROM "AnalysisTask";
DROP TABLE "AnalysisTask";
ALTER TABLE "new_AnalysisTask" RENAME TO "AnalysisTask";
CREATE UNIQUE INDEX "AnalysisTask_bookId_key" ON "AnalysisTask"("bookId");
CREATE INDEX "AnalysisTask_status_idx" ON "AnalysisTask"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
