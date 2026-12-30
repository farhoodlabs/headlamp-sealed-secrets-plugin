#!/usr/bin/env node
/**
 * Keeps artifacthub-pkg.yml in step with the release.
 *
 *   node scripts/artifacthub.mjs check
 *       Validate the file: required fields, version equal to package.json,
 *       archive URL belonging to that version, checksum format.
 *
 *   node scripts/artifacthub.mjs release <owner/repo> <tarball>
 *       Set version (from package.json), createdAt, archive URL and checksum
 *       for a release tarball.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const FILE = 'artifacthub-pkg.yml';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
let pkg = readFileSync(FILE, 'utf8');

/** Value of a `key: value` line, without quotes. Keys are unique in this file. */
function get(key) {
  const match = pkg.match(new RegExp(`^\\s*${key}:[ \\t]*(.*)$`, 'm'));
  return match ? match[1].trim().replace(/^(["'])(.*)\1$/, '$2') : undefined;
}

function set(key, value) {
  const line = new RegExp(`^(\\s*${key}:[ \\t]*).*$`, 'm');
  if (!line.test(pkg)) throw new Error(`${FILE}: missing key ${key}`);
  pkg = pkg.replace(line, (_, prefix) => `${prefix}"${value}"`);
}

function check() {
  const errors = [];
  for (const key of ['version', 'name', 'displayName', 'createdAt', 'description', 'homeURL']) {
    if (!get(key)) errors.push(`missing field: ${key}`);
  }
  if (get('version') !== version) {
    errors.push(`version is ${get('version')}, package.json has ${version}`);
  }
  if (Number.isNaN(Date.parse(get('createdAt')))) errors.push('createdAt is not a date');

  const url = get('headlamp/plugin/archive-url') ?? '';
  if (!url.startsWith(`${get('homeURL')}/releases/download/v${version}/`)) {
    errors.push(`archive-url does not point at the v${version} release of homeURL: ${url}`);
  }
  if (!/^sha256:[0-9a-f]{64}$/.test(get('headlamp/plugin/archive-checksum') ?? '')) {
    errors.push('archive-checksum must be sha256:<64 hex characters>');
  }

  for (const error of errors) console.error(`::error file=${FILE}::${error}`);
  if (errors.length > 0) process.exit(1);
  console.log(`${FILE} is valid for v${version}`);
}

function release(repository, tarball) {
  if (!repository || !tarball) throw new Error('usage: release <owner/repo> <tarball>');
  const checksum = createHash('sha256').update(readFileSync(tarball)).digest('hex');
  const home = `https://github.com/${repository}`;
  set('version', version);
  set('createdAt', new Date().toISOString().replace(/\.\d+Z$/, 'Z'));
  set('headlamp/plugin/archive-url', `${home}/releases/download/v${version}/${basename(tarball)}`);
  set('headlamp/plugin/archive-checksum', `sha256:${checksum}`);
  writeFileSync(FILE, pkg);
  console.log(`${FILE} updated for v${version}, sha256:${checksum}`);
}

const [command, ...args] = process.argv.slice(2);
if (command === 'check') check();
else if (command === 'release') release(...args);
else throw new Error('usage: artifacthub.mjs check | release <owner/repo> <tarball>');
