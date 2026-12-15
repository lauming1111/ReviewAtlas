#!/usr/bin/env node
/**
 * Prints the uninstall survey's numbers in one command.
 *
 * One wrangler call per run on purpose: each remote call takes minutes, so every
 * statement travels in a single `d1 execute --command`.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);

const USAGE = 'Usage: npm run report -- [--days N] [--notes N] [--local]';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKER_DIR = path.resolve(HERE, '..');
const WRANGLER = path.join(WORKER_DIR, 'node_modules', '.bin', 'wrangler');
const DATABASE = 'review-atlas-survey';
const DAY_MS = 24 * 60 * 60 * 1000;

function usage(message) {
  if (message) console.error(message);
  console.error(USAGE);
  process.exit(1);
}

function integer(value, min, max, flag) {
  if (value === undefined || !/^\d+$/.test(value)) usage(`${flag} needs a whole number`);
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) usage(`${flag} must be between ${min} and ${max}`);
  return n;
}

function parseArgs(argv) {
  const opts = { days: 30, notes: 20, local: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const eq = arg.indexOf('=');
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);
    if (name === '--local' && eq === -1) {
      opts.local = true;
    } else if (name === '--days') {
      const value = eq === -1 ? argv[i + 1] : inline;
      if (eq === -1) i += 1;
      opts.days = integer(value, 1, 3650, '--days');
    } else if (name === '--notes') {
      const value = eq === -1 ? argv[i + 1] : inline;
      if (eq === -1) i += 1;
      opts.notes = integer(value, 0, 200, '--notes');
    } else {
      usage(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function printTable(title, headers, rows) {
  console.log('');
  console.log(title);
  if (rows.length === 0) {
    console.log('(none)');
    return;
  }
  const cells = rows.map((row) => row.map((cell) => (cell === null || cell === undefined ? '' : String(cell))));
  const widths = headers.map((header, i) =>
    Math.max(header.length, ...cells.map((row) => (row[i] || '').length)));
  const line = (values) => values.map((value, i) => (value || '').padEnd(widths[i])).join('  ').trimEnd();
  console.log(line(headers));
  cells.forEach((row) => console.log(line(row)));
}

function oneLine(value) {
  return value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim();
}

function flagText(value) {
  return value === null || value === undefined || value === '' ? 'unknown' : String(value);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  if (!opts.local && !process.env.CLOUDFLARE_ACCOUNT_ID) {
    console.error("Set CLOUDFLARE_ACCOUNT_ID first (the id from `npx wrangler whoami`). Without it wrangler's account lookup can hang.");
    process.exit(1);
  }

  // d1 execute has no bind parameters, so the cutoff is inlined — but only after this check.
  const cutoff = new Date(Date.now() - opts.days * DAY_MS).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cutoff)) {
    console.error(`Could not compute a UTC cutoff date (got ${cutoff})`);
    process.exit(1);
  }

  const statements = [
    // 1. Totals
    `SELECT
  (SELECT COUNT(*) FROM responses WHERE created_on >= '${cutoff}') AS answers_window,
  (SELECT COUNT(*) FROM responses) AS answers_all,
  (SELECT COALESCE(SUM(n), 0) FROM daily_counts WHERE event = 'open' AND day >= '${cutoff}') AS opens_window`,
    // 2. By version
    `SELECT version, SUM(opens) AS opens, SUM(answers) AS answers FROM (
  SELECT COALESCE(version, '') AS version, n AS opens, 0 AS answers
    FROM daily_counts WHERE event = 'open' AND day >= '${cutoff}'
  UNION ALL
  SELECT COALESCE(version, ''), 0, 1
    FROM responses WHERE created_on >= '${cutoff}'
) GROUP BY version ORDER BY opens DESC, answers DESC, version`,
    // 3. By install age and used flag
    `SELECT age, used, SUM(opens) AS opens, SUM(answers) AS answers FROM (
  SELECT COALESCE(age, '') AS age, COALESCE(used, '') AS used, n AS opens, 0 AS answers
    FROM daily_counts WHERE event = 'open' AND day >= '${cutoff}'
  UNION ALL
  SELECT COALESCE(age, ''), CAST(COALESCE(used, '') AS TEXT), 0, 1
    FROM responses WHERE created_on >= '${cutoff}'
) GROUP BY age, used ORDER BY age, used`,
    // 4. Reasons
    `SELECT j.value AS reason, COUNT(*) AS n
  FROM responses, json_each(responses.reasons) j
  WHERE responses.created_on >= '${cutoff}'
  GROUP BY j.value ORDER BY n DESC, reason`,
    // 5. Failures
    `SELECT day, event, SUM(n) AS n
  FROM daily_counts
  WHERE event LIKE 'fail-%' AND day >= '${cutoff}'
  GROUP BY day, event ORDER BY day DESC, event`,
    // 6. Latest notes
    `SELECT created_on AS day, version, age, used, reasons, note
  FROM responses WHERE note IS NOT NULL
  ORDER BY id DESC LIMIT ${opts.notes}`,
  ];

  let stdout;
  try {
    const pending = run(
      WRANGLER,
      ['d1', 'execute', DATABASE, opts.local ? '--local' : '--remote', '--json', '--command', statements.join(';\n')],
      {
        cwd: WORKER_DIR,
        env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' },
        maxBuffer: 20 * 1024 * 1024,
        timeout: 10 * 60 * 1000,
      },
    );
    // execFile's `stdio` is ignored, so stdin stays an open pipe; wrangler can then wait on a prompt forever.
    pending.child.stdin?.end();
    const result = await pending;
    stdout = result.stdout;
  } catch (err) {
    const stderr = err && err.stderr ? String(err.stderr).trim() : '';
    console.error(stderr || (err && err.message) || 'wrangler failed');
    process.exit(1);
  }

  let results;
  try {
    results = JSON.parse(stdout);
  } catch {
    console.error("Could not read wrangler's JSON output:");
    console.error(stdout.trim());
    process.exit(1);
  }
  if (!Array.isArray(results) || results.length < statements.length) {
    console.error('wrangler returned fewer results than statements:');
    console.error(stdout.trim());
    process.exit(1);
  }
  const rows = statements.map((_, i) => (results[i] && Array.isArray(results[i].results) ? results[i].results : []));

  const totals = rows[0][0] || { answers_window: 0, answers_all: 0, opens_window: 0 };
  printTable(
    `Totals (last ${opts.days} days)`,
    ['answers (window)', 'answers (all time)', 'opens (window)'],
    [[totals.answers_window, totals.answers_all, totals.opens_window]],
  );

  printTable(
    `By version (last ${opts.days} days)`,
    ['version', 'opens', 'answers', 'answer rate'],
    rows[1].map((row) => {
      const opens = Number(row.opens) || 0;
      const answers = Number(row.answers) || 0;
      const rate = opens > 0 ? (answers / opens).toFixed(2) : '-';
      return [flagText(row.version), opens, answers, rate];
    }),
  );

  printTable(
    `By install age and used flag (last ${opts.days} days)`,
    ['age', 'used', 'opens', 'answers'],
    rows[2].map((row) => [flagText(row.age), flagText(row.used), Number(row.opens) || 0, Number(row.answers) || 0]),
  );

  printTable(
    `Reasons (last ${opts.days} days)`,
    ['reason', 'count'],
    rows[3].map((row) => [row.reason, Number(row.n) || 0]),
  );

  printTable(
    `Failures (last ${opts.days} days)`,
    ['day', 'event', 'n'],
    rows[4].map((row) => [row.day, row.event, Number(row.n) || 0]),
  );

  printTable(
    `Latest notes (up to ${opts.notes})`,
    ['day', 'version', 'age', 'used', 'reasons', 'note'],
    rows[5].map((row) => {
      let reasons = '';
      try {
        const parsed = JSON.parse(row.reasons);
        if (Array.isArray(parsed)) reasons = parsed.join(', ');
      } catch {
        reasons = row.reasons ? String(row.reasons) : '';
      }
      return [
        oneLine(row.day),
        flagText(oneLine(row.version)),
        flagText(oneLine(row.age)),
        flagText(row.used),
        oneLine(reasons),
        oneLine(row.note),
      ];
    }),
  );
}

await main();
