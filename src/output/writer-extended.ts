import fs from 'node:fs/promises';
import path from 'node:path';
import { ensureDir } from './writer.js';

export async function writeText(filePath: string, content: string): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, 'utf8');
}
