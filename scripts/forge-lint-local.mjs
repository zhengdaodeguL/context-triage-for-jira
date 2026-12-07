// Run Forge's client-side linters without `forge login` (CI/offline use).
// The official `forge lint` command requires Atlassian login in CLI 16+;
// this script invokes the same @forge/lint package the CLI bundles, in
// client-side mode, against manifest.yml and src/**.
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function cliNodeModules() {
  const candidates = [];
  try {
    const forgeBin = execSync('command -v forge', { encoding: 'utf8' }).trim();
    candidates.push(join(dirname(forgeBin), '..', 'lib', 'node_modules', '@forge', 'cli', 'node_modules'));
    candidates.push(join(dirname(forgeBin), '..', 'node_modules'));
  } catch { /* fall through */ }
  candidates.push('/usr/lib/node_modules/@forge/cli/node_modules');
  candidates.push('/usr/local/lib/node_modules/@forge/cli/node_modules');
  for (const dir of candidates) {
    try { statSync(join(dir, '@forge', 'lint')); return dir; } catch { /* next */ }
  }
  throw new Error('Could not locate @forge/lint bundled with the Forge CLI. Install @forge/cli first.');
}

const cliModules = cliNodeModules();
const { lint, problemCount } = require(join(cliModules, '@forge', 'lint'));
const YAML = require(join(cliModules, 'yaml'));

const manifest = YAML.parse(readFileSync(join(root, 'manifest.yml'), 'utf8'));

function collect(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return collect(path);
    return /\.(js|jsx|ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

const files = [join(root, 'manifest.yml'), ...collect(join(root, 'src'))];
const logger = {
  debug: () => {}, info: () => {}, warn: () => {}, error: () => {},
  trace: () => {}, fatal: () => {}, child: () => logger,
};
const statsigService = { getDeprecatedRuntimes: async () => [] };

const results = await lint(files, manifest, 'development', logger, statsigService, {
  linter: { mode: 'client-side' },
});

let problems = 0;
for (const result of results) {
  const { file, errors = [], warnings = [] } = result;
  for (const e of errors) { console.log(`ERROR ${file}: ${e.message ?? JSON.stringify(e)}`); problems++; }
  for (const w of warnings) { console.log(`WARN  ${file}: ${w.message ?? JSON.stringify(w)}`); }
}
const counts = problemCount(results);
console.log(`Forge client-side lint: ${counts.errors} errors, ${counts.warnings} warnings, ${counts.approvals} approvals`);
process.exit(counts.errors > 0 ? 1 : 0);
