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
- **schema.prisma** - 10 tables: books, chapters, characters, character_aliases, character_descriptions, character_appearances, chapter_characters, chapter_relations, book_relations, analysis_tasks
- **migrations/** - Versioned migration files
- **data/book-graph.db** - SQLite database file

### Frontend (client/src/)
- **App.tsx** - Main component, orchestrates all state and views
- **hooks/useApi.ts** - Centralized API client hook
- **components/Header.tsx** - Sticky header with logo, book title, and upload button
- **components/FileUpload.tsx** - Drag-and-drop file upload with glassmorphism style
- **components/GraphVisualization.tsx** - D3 force-directed graph with fullscreen mode
- **components/DemoGraphVisualization.tsx** - Demo graph for homepage (红楼梦 example)
- **components/TimelineSlider.tsx** - Chapter range control
- **components/CharacterList.tsx** - Horizontal/vertical character list with search
- **components/CharacterDetail.tsx** - Character detail modal

### Frontend Dependencies
- **framer-motion** - Animation library for smooth transitions and micro-interactions
- **@phosphor-icons/react** - Icon library (replaces emojis)
- **d3** - Force-directed graph visualization
- **Tailwind CSS v3** - Styling with custom config

### Design Guidelines
- **Font**: Outfit (Google Fonts) - never use Inter
- **Color**: Teal/Cyan accent, Slate neutrals - never use AI Purple/Blue
- **Icons**: Phosphor Icons only - never use emojis in UI
- **Layout**: Asymmetric layouts preferred, avoid centered 3-card grids
- **Animation**: Framer Motion with spring physics (stiffness: 100, damping: 20)
- **Glassmorphism**: `.glass` class for frosted glass effect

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

**Analysis Task Management**:
- Tasks are independent (no foreign key to Book table)
- Completed tasks are deleted immediately (not kept as 'completed' status)
- Frontend polls `/api/tasks` only when tasks exist, stops when empty

**Prisma ORM**:
- Supports SQLite (libsql adapter) and PostgreSQL (pg adapter)
- Switching databases: change DATABASE_URL + adapter in db/index.ts
- Migrations tracked in prisma/migrations/

**History Tracking** (types.ts):
- `aliasesHistory[]` - Alias with first-appearing chapter
- `descriptionHistory[]` - Description updates per chapter
- Enables spoiler-free viewing by filtering by chapter

**Homepage Demo Graph**:
- Uses separate `DemoGraphVisualization` component with smaller node sizes
- Shows 红楼梦 characters as example (15 characters, 17 relations)
- Non-interactive (no drag, no click) for demonstration only

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload and analyze eBook |
| GET | `/api/tasks` | List active analysis tasks (excludes completed) |
| GET | `/api/tasks/:id` | Get task status |
| GET | `/api/books` | List analyzed books (includes characterCount, relationCount) |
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
- Frontend styling uses custom Tailwind config with accent colors