# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**人物图谱 (book-graph)** is an eBook character relationship analysis tool. Users upload an EPUB/TXT file, and AI extracts characters and relationships chapter-by-chapter, visualizing them as an interactive D3.js force-directed graph. The timeline slider lets users explore character networks at any chapter range without spoilers.

## Commands

### Backend (server/)
```bash
npm run dev    # Start dev server with hot reload (tsx watch, port 3001)
npm run build  # Compile TypeScript to dist/
npm start      # Run compiled server
```

### Frontend (client/)
```bash
npm run dev    # Start Vite dev server (port 3000, proxies /api to port 3001)
npm run build  # Production build
npm run preview # Preview production build
```

### Running the Full App
1. Terminal 1: `cd server && npm run dev`
2. Terminal 2: `cd client && npm run dev`
3. Open http://localhost:3000

## Environment Configuration

Create `server/.env` or set environment variables:
- `OPENAI_API_KEY` - API key for the AI service
- `OPENAI_BASE_URL` - OpenAI-compatible API endpoint (e.g., bailian, DeepSeek)
- `OPENAI_MODEL` - Model name (default: gpt-3.5-turbo)
- `PORT` - Backend port (default: 3001)

## Architecture

### Backend (server/src/)
- **index.ts** - Express server entry, middleware setup
- **routes.ts** - REST API endpoints (upload, books, graph, characters, delete)
- **parser.ts** - EPUB/TXT parsing and chapter splitting
- **analyzer.ts** - Core AI analysis with **batch + incremental context** strategy
- **types.ts** - Shared TypeScript interfaces (Character, Relation, BookData, etc.)

### Frontend (client/src/)
- **App.tsx** - Main component, orchestrates all state and views
- **hooks/useApi.ts** - Centralized API client hook
- **components/GraphVisualization.tsx** - D3 force-directed graph wrapper
- **components/CharacterGraph.tsx** - D3 rendering logic
- **components/TimelineSlider.tsx** - Chapter range control

### Key Architectural Decisions

**Batch Processing Strategy** (analyzer.ts):
- Chapters are processed in batches of 10 (`BATCH_SIZE`)
- Each batch receives accumulated character/relation context from previous batches
- This maintains continuity across chapters and reduces API calls by ~90%
- 1-second delay between batches to avoid rate limits

**Data Persistence**:
- In-memory Map for runtime, JSON files in `data/` directory for persistence
- `uploads/` stores temporary uploaded files (both gitignored)

**Timeline Control**:
- `getDataUpToChapter()` in analyzer.ts filters characters/relations by chapter range
- Enables spoiler-free exploration

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload and analyze eBook |
| GET | `/api/books` | List analyzed books |
| GET | `/api/books/:id` | Get book details |
| GET | `/api/books/:id/graph?chapter=N` | Get graph data up to chapter N |
| GET | `/api/books/:id/characters/:name` | Get character details |
| DELETE | `/api/books/:id` | Delete book data |

## Important Notes

- No test framework, linter, or CI configured yet
- The AI model must return strict JSON format (parser handles markdown code blocks)
- Chapter content is truncated to 5000 chars per chapter in prompts to control token usage
- Character names must remain consistent across chapters (prompt explicitly requires this)