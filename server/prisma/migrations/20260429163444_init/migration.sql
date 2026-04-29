-- CreateTable
CREATE TABLE "Book" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "totalChapters" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AnalysisTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT NOT NULL,
    "totalChapters" INTEGER NOT NULL DEFAULT 0,
    "analyzedChapters" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnalysisTask_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Chapter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "chapterIndex" INTEGER NOT NULL,
    "chapterTitle" TEXT NOT NULL,
    "chapter_summary" TEXT NOT NULL,
    CONSTRAINT "Chapter_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Character" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    CONSTRAINT "Character_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterAlias" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chapter" INTEGER NOT NULL,
    CONSTRAINT "CharacterAlias_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterDescription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "chapter" INTEGER NOT NULL,
    CONSTRAINT "CharacterDescription_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CharacterAppearance" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "characterId" TEXT NOT NULL,
    "chapterIndex" INTEGER NOT NULL,
    "chapterTitle" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    CONSTRAINT "CharacterAppearance_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChapterCharacter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chapterId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    CONSTRAINT "ChapterCharacter_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ChapterCharacter_characterId_fkey" FOREIGN KEY ("characterId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ChapterRelation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chapterId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "strength" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "chapter" INTEGER NOT NULL,
    CONSTRAINT "ChapterRelation_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "Chapter" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ChapterRelation_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ChapterRelation_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Character" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Relation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "from" TEXT NOT NULL,
    "to" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "strength" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    CONSTRAINT "Relation_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Book_createdAt_idx" ON "Book"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AnalysisTask_bookId_key" ON "AnalysisTask"("bookId");

-- CreateIndex
CREATE INDEX "AnalysisTask_status_idx" ON "AnalysisTask"("status");

-- CreateIndex
CREATE INDEX "Chapter_bookId_chapterIndex_idx" ON "Chapter"("bookId", "chapterIndex");

-- CreateIndex
CREATE UNIQUE INDEX "Chapter_bookId_chapterIndex_key" ON "Chapter"("bookId", "chapterIndex");

-- CreateIndex
CREATE INDEX "Character_bookId_idx" ON "Character"("bookId");

-- CreateIndex
CREATE UNIQUE INDEX "Character_bookId_name_key" ON "Character"("bookId", "name");

-- CreateIndex
CREATE INDEX "CharacterAlias_characterId_idx" ON "CharacterAlias"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterAlias_characterId_name_key" ON "CharacterAlias"("characterId", "name");

-- CreateIndex
CREATE INDEX "CharacterDescription_characterId_chapter_idx" ON "CharacterDescription"("characterId", "chapter");

-- CreateIndex
CREATE INDEX "CharacterAppearance_characterId_idx" ON "CharacterAppearance"("characterId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterAppearance_characterId_chapterIndex_key" ON "CharacterAppearance"("characterId", "chapterIndex");

-- CreateIndex
CREATE INDEX "ChapterCharacter_chapterId_idx" ON "ChapterCharacter"("chapterId");

-- CreateIndex
CREATE UNIQUE INDEX "ChapterCharacter_chapterId_characterId_key" ON "ChapterCharacter"("chapterId", "characterId");

-- CreateIndex
CREATE INDEX "ChapterRelation_chapterId_idx" ON "ChapterRelation"("chapterId");

-- CreateIndex
CREATE INDEX "ChapterRelation_fromId_idx" ON "ChapterRelation"("fromId");

-- CreateIndex
CREATE INDEX "ChapterRelation_toId_idx" ON "ChapterRelation"("toId");

-- CreateIndex
CREATE INDEX "ChapterRelation_chapter_idx" ON "ChapterRelation"("chapter");

-- CreateIndex
CREATE INDEX "Relation_bookId_idx" ON "Relation"("bookId");

-- CreateIndex
CREATE INDEX "Relation_bookId_from_idx" ON "Relation"("bookId", "from");

-- CreateIndex
CREATE INDEX "Relation_bookId_to_idx" ON "Relation"("bookId", "to");

-- CreateIndex
CREATE UNIQUE INDEX "Relation_bookId_from_to_key" ON "Relation"("bookId", "from", "to");
