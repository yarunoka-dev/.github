// Checks a repository's docs/ against the docs convention — the CI-side
// second layer of the two-layer validation, so a violation reaches the
// author on the PR instead of surfacing when the website ingests the tag.
// structure.mjs and frontmatter.mjs are verbatim copies of the website's
// tools/lib modules (the master); sync them when the master changes.
//
// Usage: node check-docs.mjs <docsDir> --vocabulary concepts,guides,reference
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { validateDocsStructure } from './structure.mjs';
import { validateFrontmatter } from './frontmatter.mjs';

const [docsDir, flag, vocabularyArg] = process.argv.slice(2);
if (!docsDir || flag !== '--vocabulary' || !vocabularyArg) {
  console.error('usage: node check-docs.mjs <docsDir> --vocabulary a,b,c');
  process.exit(2);
}
const vocabulary = vocabularyArg.split(',');

async function listFiles(dir, prefix = '') {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listFiles(path.join(dir, entry.name), rel)));
    } else {
      files.push(rel);
    }
  }
  return files;
}

const files = await listFiles(docsDir);
const errors = validateDocsStructure(files, vocabulary);
for (const file of files) {
  // Embed fragments (_*.md) are not pages and carry no frontmatter; assets
  // are not Markdown. Both mirror the website's ingest skip.
  if (!file.endsWith('.md') || file.startsWith('assets/') || file.startsWith('_')) continue;
  const source = await fs.readFile(path.join(docsDir, file), 'utf8');
  errors.push(...validateFrontmatter(source, file));
}

if (errors.length > 0) {
  console.error(`docs convention violations (${errors.length}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`docs/ conforms to the convention (${files.length} files)`);
