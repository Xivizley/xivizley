import { STACK_TEMPLATES } from '../lib/data/templates';
import fs from 'fs';
import path from 'path';

const targetDir =
  process.env['TARGET_DIR'] || path.resolve(__dirname, '../../xivizley-public/templates');
console.log('Writing 31 templates to:', targetDir);

let count = 0;
for (const t of STACK_TEMPLATES) {
  const dir = path.join(targetDir, t.id);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  // Write docker-compose.yml
  fs.writeFileSync(path.join(dir, 'docker-compose.yml'), t.composeSnippet.trim() + '\n', 'utf-8');

  // Write README.md for this stack
  const stackReadme = [
    `# ${t.title}`,
    `> ${t.subtitle || t.description || 'Production-ready Docker Compose stack curated for XIVIZLEY.'}`,
    '',
    `- **Category:** ${t.category}`,
    `- **Estimated RAM:** ${(t as any).estimatedRam || '1-2 GB'}`,
    `- **Recommended Ports:** ${((t as any).ports || []).join(', ') || 'N/A'}`,
    `- **Official Catalog:** https://xivizley.com.tr/templates`,
    '',
    '## 🚀 Quick Start',
    'Run directly with Docker Compose:',
    '```bash',
    'docker compose up -d',
    '```',
    '',
    '## 🎨 Visual Architecture & Customization',
    'To customize ports, add volumes, or attach other services interactively without YAML errors:',
    '👉 **[Open in XIVIZLEY Architect](https://xivizley.com.tr/architect)**',
    ''
  ].join('\n');

  fs.writeFileSync(path.join(dir, 'README.md'), stackReadme, 'utf-8');
  count++;
}

console.log('Successfully exported', count, 'templates to public showcase repo!');
