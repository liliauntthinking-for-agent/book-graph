# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**人物图谱 (book-graph)** is an eBook character relationship analysis tool. Users upload an EPUB/TXT file, and AI extracts characters and relationships chapter-by-chapter, visualizing them as an interactive D3.js force-directed graph. The timeline slider lets users explore character networks at any chapter range without spoilers.

## Commands

### Backend (server/)
```bash
npm run dev    # Start dev server with hot reload (tsx watch, port 7301)
npm run build  # Compile TypeScript to dist/
npm start      # Run compiled server

# Prisma commands
npx prisma migrate dev   # Run migrations (development)
npx prisma migrate deploy # Run migrations (production)
npx prisma generate      # Generate Prisma client
npx prisma studio        # Open database GUI
```

### Frontend (client/)
```bash
npm run dev    # Start Vite dev server (port 7300, proxies /api to port 7301)
npm run build  # Production build
npm run preview # Preview production build
```

### Running the Full App
1. Terminal 1: `cd server && npm run dev`
2. Terminal 2: `cd client && npm run dev`
3. Open http://localhost:7300

## Environment Configuration

Create `server/.env` or set environment variables:
- `OPENAI_API_KEY` - API key for the AI service
- `OPENAI_BASE_URL` - OpenAI-compatible API endpoint
- `OPENAI_MODEL` - Model name
- `PORT` - Backend port (default: 7301)
- `DATABASE_URL` - Database connection string

### SQLite (Development)
```env
DATABASE_URL="file:./prisma/data/book-graph.db"
```

### PostgreSQL (Production)
```env
DATABASE_URL="postgresql://user:password@localhost:5432/bookgraph"
```

## Architecture

### Backend (server/src/)
- **index.ts** - Express server entry, database connection
- **routes.ts** - REST API endpoints
- **parser.ts** - EPUB/TXT parsing and chapter splitting
- **analyzer.ts** - Core AI analysis with **batch + incremental context** strategy
- **types.ts** - Shared TypeScript interfaces
- **db/index.ts** - Prisma client initialization with libsql adapter
- **db/repository.ts** - Data access layer (CRUD operations)

### Database (prisma/)
- **schema.prisma** - 9 tables: books, chapters, characters, character_aliases, character_descriptions, character_appearances, chapter_characters, chapter_relations, book_relations, analysis_tasks
- **migrations/** - Versioned migration files
- **data/book-graph.db** - SQLite database file

### Frontend (client/src/)
- **App.tsx** - Main component, orchestrates all state and views
- **hooks/useApi.ts** - Centralized API client hook
- **components/GraphVisualization.tsx** - D3 force-directed graph with fullscreen and hover tooltips
- **components/TimelineSlider.tsx** - Chapter range control with input box

### Key Architectural Decisions

**Batch Processing Strategy** (analyzer.ts):
- Chapters are processed in batches of 10 (`BATCH_SIZE`)
- Each batch receives accumulated character/relation context from previous batches
- 1-second delay between batches to avoid rate limits

**Database Layer** (db/repository.ts):
- `importBookData()` - Batch import from analyzer results using transactions
- `getGraphUpToChapter()` - Weight calculation + character/relation filtering
- `getCharacterDetail()` - Character detail with chapter-based filtering
- Weight calculation: +10 per appearance, -1 decay, range 0-1000

**Prisma ORM**:
- Supports SQLite (libsql adapter) and PostgreSQL (pg adapter)
- Switching databases: change DATABASE_URL + adapter in db/index.ts
- Migrations tracked in prisma/migrations/

**History Tracking** (types.ts):
- `aliasesHistory[]` - Alias with first-appearing chapter
- `descriptionHistory[]` - Description updates per chapter
- Enables spoiler-free viewing by filtering by chapter

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload and analyze eBook |
| GET | `/api/tasks` | List active analysis tasks |
| GET | `/api/tasks/:id` | Get task status |
| GET | `/api/books` | List analyzed books |
| GET | `/api/books/:id` | Get book details |
| GET | `/api/books/:id/graph?chapter=N` | Get graph data up to chapter N |
| GET | `/api/books/:id/characters/:name?chapter=N` | Get character details filtered by chapter |
| DELETE | `/api/books/:id` | Delete book data |

## Important Notes

- No test framework, linter, or CI configured yet
- The AI model must return strict JSON format
- Chapter content truncated to 5000 chars in prompts
- Character names must remain consistent across chapters
- Hover tooltip shows relationship type (strength highest, chapter latest)
- Database path: `server/prisma/data/book-graph.db`