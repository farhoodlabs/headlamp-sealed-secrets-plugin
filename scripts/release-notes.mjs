import { readFileSync } from 'node:fs';

// Release tags are on separate candidate branches, so auto-generated notes may
// start with an older tag. Use only the reviewed entry for this exact version.
const [version] = process.argv.slice(2);
const sections = readFileSync('CHANGELOG.md', 'utf8')
  .replace(/\r\n/g, '\n')
  .split(/^## /m)
  .slice(1)
  .filter(section => section.split(/\s/, 1)[0] === `[${version}]`);

if (sections.length !== 1) throw new Error('Expected exactly one changelog entry for this release');
const notes = sections[0]
  .split('\n')
  .slice(1)
  .join('\n')
  .split(/^\[[^\]]+\]: /m, 1)[0]
  .trim();
if (!notes || !notes.split('\n').some(line => line.trim() && !line.startsWith('#'))) {
  throw new Error('Empty release notes');
}
console.log(notes);
