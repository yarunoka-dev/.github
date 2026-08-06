import { parse } from 'yaml';

// The docs convention frontmatter rule: exactly three keys, all required
// (title, description, sidebar.order), no optional keys — so a violation is
// any missing key, any extra key (docsSchema's own optional keys included),
// or a wrong type. See ops docs/docs-convention.md「frontmatter」.
const REQUIRED_KEYS = ['title', 'description', 'sidebar'];

// Returns human-readable violations for one page's source text; an empty
// array means the frontmatter conforms.
export function validateFrontmatter(source, path) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(source);
  if (!match) {
    return [`${path}: frontmatter block (---) is required`];
  }

  let data;
  try {
    data = parse(match[1]);
  } catch (error) {
    return [`${path}: frontmatter is not valid YAML — ${error.message.split('\n')[0]}`];
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return [`${path}: frontmatter must be a mapping`];
  }

  const errors = [];
  for (const key of REQUIRED_KEYS) {
    if (!(key in data)) errors.push(`${path}: frontmatter key "${key}" is required`);
  }
  for (const key of Object.keys(data)) {
    if (!REQUIRED_KEYS.includes(key)) {
      errors.push(`${path}: frontmatter key "${key}" is not allowed (allowed: title, description, sidebar.order)`);
    }
  }

  for (const key of ['title', 'description']) {
    if (key in data && (typeof data[key] !== 'string' || data[key] === '')) {
      errors.push(`${path}: frontmatter "${key}" must be a non-empty string`);
    }
  }
  if ('sidebar' in data) {
    const sidebar = data.sidebar;
    if (typeof sidebar !== 'object' || sidebar === null || Array.isArray(sidebar)) {
      errors.push(`${path}: frontmatter "sidebar" must be a mapping with only "order"`);
    } else {
      for (const key of Object.keys(sidebar)) {
        if (key !== 'order') {
          errors.push(`${path}: frontmatter key "sidebar.${key}" is not allowed (allowed: sidebar.order)`);
        }
      }
      if (typeof sidebar.order !== 'number' || !Number.isFinite(sidebar.order)) {
        errors.push(`${path}: frontmatter "sidebar.order" must be a number`);
      }
    }
  }
  return errors;
}
