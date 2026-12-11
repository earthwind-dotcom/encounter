import { readFileSync } from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { z } from 'zod';
import { parseContent } from './schemas';

/**
 * Reads a content file and validates its frontmatter against its schema (src/lib/schemas.ts).
 * A bad field throws a ContentError naming the file and the field, so the build fails on it
 * instead of shipping a page with a missing lesson or a video without captions (F188).
 */
export function readContentFile<S extends z.ZodType>(file: string, schema: S): { data: z.output<S>; content: string } {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  return { data: parseContent(schema, data, path.relative(process.cwd(), file)), content };
}
