/**
 * 数据迁移脚本：将现有 JSON 数据导入数据库
 *
 * 使用方法：npx tsx prisma/migrate-json.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { prisma } from '../src/db';
import { BookData } from '../src/types';
import * as db from '../src/db/repository';

async function migrateData() {
  const dataDir = path.join(__dirname, '../data');

  if (!fs.existsSync(dataDir)) {
    console.log('数据目录不存在，无需迁移');
    return;
  }

  const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json'));
  console.log(`发现 ${files.length} 个 JSON 数据文件`);

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    console.log(`正在迁移: ${file}`);

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const rawData = JSON.parse(content);

      // 将 allCharacters 数组转换为 Map
      const bookData: BookData = {
        ...rawData,
        allCharacters: new Map(rawData.allCharacters),
      };

      await db.importBookData(bookData);
      console.log(`✓ 成功迁移: ${bookData.title}`);

      // 迁移成功后删除 JSON 文件（可选）
      // fs.unlinkSync(filePath);
    } catch (error) {
      console.error(`✗ 迁移失败: ${file}`, error);
    }
  }

  console.log(`迁移完成`);
}

migrateData()
  .catch(console.error)
  .finally(() => prisma.$disconnect());