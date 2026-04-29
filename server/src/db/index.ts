import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';
import * as path from 'path';

// Get the base directory (where package.json is)
const baseDir = path.resolve(__dirname, '..', '..');

// SQLite database path
const dbPath = path.join(baseDir, 'prisma', 'data', 'book-graph.db');

console.log(`Database path: ${dbPath}`);

// Create Prisma adapter directly with config
const adapter = new PrismaLibSql({
  url: `file:${dbPath}`,
});

// Initialize Prisma client with adapter
export const prisma = new PrismaClient({ adapter });

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});