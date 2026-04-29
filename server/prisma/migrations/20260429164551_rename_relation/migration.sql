/*
  Warnings:

  - You are about to drop the `Relation` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "Relation";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "BookRelation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "strength" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    CONSTRAINT "BookRelation_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "BookRelation_bookId_idx" ON "BookRelation"("bookId");

-- CreateIndex
CREATE INDEX "BookRelation_bookId_from_idx" ON "BookRelation"("bookId", "from");

-- CreateIndex
CREATE INDEX "BookRelation_bookId_to_idx" ON "BookRelation"("bookId", "to");

-- CreateIndex
CREATE UNIQUE INDEX "BookRelation_bookId_from_to_key" ON "BookRelation"("bookId", "from", "to");
