import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const output = resolve(root, '.pages-site');
await mkdir(output, { recursive: true });
for (const name of ['index.html', 'styles.css', 'favicon.svg', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  await cp(resolve(root, name), resolve(output, name));
}
for (const name of ['src', 'examples', 'docs', 'media']) {
  await cp(resolve(root, name), resolve(output, name), { recursive: true, force: true });
}
console.log(`Static Pages preview staged at ${output}`);
