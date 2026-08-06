// Validates a tag's docs/ file listing against the docs convention
// (ops docs/docs-convention.md ディレクトリ構造). This implementation is the
// master of the character-set rules — the prose in CONTRIBUTING carries the
// gist only.

// index.md is the reserved entry name and also matches the kebab-case rule.
const PAGE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*\.md$/;
// "01-intro.md" style ordering prefixes leak into URLs; ordering belongs to
// sidebar.order. Digits inside a name ("2fa-setup.md") stay legal.
const NUMBERED_PREFIX = /^\d+-/;
// An underscore prefix marks an embed fragment: not a page (no URL, no
// sidebar entry, no frontmatter), only material for the site to inline —
// _get-started.md feeds the top page. Allowed at the top of docs/ only.
const FRAGMENT_NAME = /^_[a-z0-9]+(-[a-z0-9]+)*\.md$/;

function pageNameErrors(path, name) {
  if (!PAGE_NAME.test(name)) {
    return [`${path}: page names must be kebab-case (a-z, 0-9, single hyphens)`];
  }
  if (NUMBERED_PREFIX.test(name)) {
    return [`${path}: numbered prefixes are forbidden — order pages with sidebar.order`];
  }
  return [];
}

// `paths` is the flat file listing of docs/ (POSIX-relative, files only).
// Returns human-readable violations; an empty array means the tag conforms.
export function validateDocsStructure(paths, vocabulary) {
  const errors = [];
  const files = new Set(paths);
  const topDirs = new Set();
  for (const path of paths) {
    const segments = path.split('/');
    if (segments.length > 1) topDirs.add(segments[0]);

    // Assets are exempt from depth and naming rules: they never form page
    // URLs (Astro rewrites them to hashed output names).
    if (segments[0] === 'assets' && segments.length > 1) continue;

    if (segments.length === 1) {
      const name = segments[0];
      if (name === 'index.md') continue;
      if (name.startsWith('_')) {
        if (!FRAGMENT_NAME.test(name)) {
          errors.push(`${path}: fragment names must be _ + kebab-case (a-z, 0-9, single hyphens)`);
        }
      } else if (!name.endsWith('.md')) {
        errors.push(`${path}: files outside assets/ must be .md`);
      } else if (!vocabulary.includes(name.slice(0, -3))) {
        errors.push(`${path}: not in the top-level vocabulary (${vocabulary.join(', ')})`);
      }
    } else if (segments.length === 2) {
      const [dir, name] = segments;
      if (!vocabulary.includes(dir)) {
        errors.push(`${path}: directory "${dir}" is not in the top-level vocabulary (${vocabulary.join(', ')})`);
        continue;
      }
      if (!name.endsWith('.md')) {
        errors.push(`${path}: files outside assets/ must be .md`);
      } else {
        errors.push(...pageNameErrors(path, name));
      }
    } else {
      errors.push(`${path}: pages may not nest below a vocabulary entry`);
    }
  }

  if (!files.has('index.md')) {
    errors.push('index.md: required at the top of docs/ (the version root page)');
  }
  for (const dir of topDirs) {
    if (!vocabulary.includes(dir)) continue;
    if (files.has(`${dir}.md`)) {
      errors.push(`${dir}: present as both ${dir}.md and ${dir}/ — the two forms are exclusive`);
    }
    if (!files.has(`${dir}/index.md`)) {
      errors.push(`${dir}/index.md: required inside a directory-form vocabulary entry`);
    }
  }
  return errors;
}
