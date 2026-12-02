#!/usr/bin/env node
// Expo Simulators budget guard. ALL simulator sessions (qa agent or human) go through this.
//
// Hard stop: never exceed the plan's included minutes. Expo bills per second, has no
// "minutes used" API and no documented overage cap, so we compute usage ourselves from
// `eas simulator:list` and FAIL CLOSED: if usage can't be read, no session starts.
//
//   node scripts/sim-budget.mjs status
//   node scripts/sim-budget.mjs start --build-id <id> [--name "qa 1.8"]
//   node scripts/sim-budget.mjs stop [--id <session-id>]     (stops ALL in-progress if no id)
//
// Env overrides: SIM_INCLUDED_MIN (default 60), SIM_SAFETY_MIN (default 5),
// SIM_CYCLE_START (ISO date of the billing-cycle start). Default: a ROLLING 31-day window, which
// always contains the current part of any monthly billing cycle, so it can only over-count, never under.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const INCLUDED = Number(process.env.SIM_INCLUDED_MIN ?? 60); // Starter: 60 min/month (until 2027)
const SAFETY = Number(process.env.SIM_SAFETY_MIN ?? 5); // margin for billing granularity / stop latency
const HARD_CAP = INCLUDED - SAFETY; // 55 by default
const MAX_SESSION = 20; // never book a long session
const MAX_IDLE = 3; // auto-stop idle sessions fast
const MIN_TO_START = 5; // don't start a session that can't do useful work

function cycleStart() {
  if (process.env.SIM_CYCLE_START) return new Date(process.env.SIM_CYCLE_START);
  return new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
}

// eas-cli's JS entry, so Windows can run it with node directly (no shell, args stay intact).
function easEntry() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const roots = [
    path.join(here, '..', 'node_modules'), // project-local eas-cli
    path.join(path.dirname(process.execPath), 'node_modules'), // Windows global (npm/nvm default prefix)
  ];
  for (const root of roots) {
    const pkg = path.join(root, 'eas-cli', 'package.json');
    if (!existsSync(pkg)) continue;
    const bin = JSON.parse(readFileSync(pkg, 'utf8')).bin;
    const rel = typeof bin === 'string' ? bin : bin?.eas;
    if (rel && existsSync(path.join(root, 'eas-cli', rel))) return path.join(root, 'eas-cli', rel);
  }
  return null;
}

// Quote one argument for cmd.exe /s /c. Anything cmd could reinterpret inside quotes is refused.
function cmdQuote(a) {
  if (/["%!\r\n^]/.test(a))
    die(`argument ${JSON.stringify(a)} has characters that are unsafe to pass through cmd.exe.`);
  return `"${a}"`;
}

function eas(args) {
  const opts = { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] };
  if (process.platform !== 'win32') return execFileSync('npx', ['eas', ...args], opts);
  // No `shell: true`: it re-split quoted args ("qa 2.0 A" → "qa", "2.0", "A").
  const entry = easEntry();
  if (entry) return execFileSync(process.execPath, [entry, ...args], opts);
  // Fallback: npx.cmd is a batch file, which Node only runs through cmd.exe; quote every arg ourselves.
  const line = ['npx.cmd', 'eas', ...args].map(cmdQuote).join(' ');
  return execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `"${line}"`], {
    ...opts,
    windowsVerbatimArguments: true,
  });
}

function die(msg, code = 2) {
  console.error(`SIM-BUDGET STOP: ${msg}`);
  process.exit(code);
}

const pick = (o, keys) => keys.map((k) => o?.[k]).find((v) => v !== undefined && v !== null);

function sessionMinutes(s, now) {
  // Prefer an explicit duration if eas-cli returns one; otherwise derive from timestamps.
  const secs = pick(s, ['durationSeconds', 'billedSeconds', 'usageSeconds']);
  if (typeof secs === 'number') return secs / 60;
  const mins = pick(s, ['durationMinutes', 'billedMinutes']);
  if (typeof mins === 'number') return mins;
  const startRaw = pick(s, ['startedAt', 'readyAt', 'startTime', 'createdAt']);
  if (!startRaw) return null;
  const endRaw = pick(s, ['finishedAt', 'stoppedAt', 'endedAt', 'endTime', 'completedAt']);
  const start = new Date(startRaw).getTime();
  const st = String(pick(s, ['status', 'state']) ?? '').toLowerCase();
  if (!endRaw && ['stopped', 'errored', 'finished'].includes(st)) return null; // ended but no end time: don't guess
  const end = endRaw ? new Date(endRaw).getTime() : now; // still running → count up to now
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.max(0, end - start) / 60000;
}

function usage() {
  const cycle = cycleStart();
  const after = cycle.toISOString();
  let raw;
  try {
    // NB: --after is a pagination cursor, not a date. Fetch newest 100 and filter by date here.
    raw = eas(['simulator:list', '--limit', '100', '--json', '--non-interactive']);
  } catch (e) {
    die(`could not read usage via "eas simulator:list" (${String(e.message).split('\n')[0]}).`);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    die('could not parse "eas simulator:list --json" output.');
  }
  const list = Array.isArray(data) ? data : pick(data, ['sessions', 'items', 'data']);
  if (!Array.isArray(data) && !Array.isArray(list))
    die('unexpected "simulator:list" shape — refusing to guess usage.');
  const all = Array.isArray(list) ? list : [];
  const createdMs = (s) =>
    new Date(pick(s, ['createdAt', 'startedAt', 'readyAt', 'startTime'])).getTime();
  if (all.some((s) => Number.isNaN(createdMs(s))))
    die('a session has no readable start date — refusing to guess usage.');
  const inCycle = all.filter((s) => createdMs(s) >= cycle.getTime());
  if ((data?.pageInfo?.hasNextPage || all.length >= 100) && inCycle.length === all.length)
    die('100+ sessions this cycle — list may be truncated; refusing to guess usage.');
  const now = Date.now();
  let used = 0;
  const running = [];
  for (const s of inCycle) {
    const m = sessionMinutes(s, now);
    if (m === null)
      die(
        `can't compute duration for session ${pick(s, ['id', 'name']) ?? '?'} — refusing to guess usage.`,
      );
    used += Math.ceil(m); // round every session UP to a whole minute
    const status = String(pick(s, ['status', 'state']) ?? '').toLowerCase();
    if (['new', 'queued', 'starting', 'in-progress', 'in_progress', 'running'].includes(status))
      running.push(s);
  }
  // Sessions started before this cycle but still running are also stopped by `stop`.
  for (const s of all) {
    if (inCycle.includes(s)) continue;
    const status = String(pick(s, ['status', 'state']) ?? '').toLowerCase();
    if (['new', 'queued', 'starting', 'in-progress', 'in_progress', 'running'].includes(status))
      running.push(s);
  }
  return { used, running, sessions: inCycle.length, after };
}

function status() {
  const u = usage();
  const left = HARD_CAP - u.used;
  console.log(
    JSON.stringify(
      {
        cycleStart: u.after,
        sessions: u.sessions,
        usedMin: u.used,
        hardCapMin: HARD_CAP,
        includedMin: INCLUDED,
        leftMin: left,
        running: u.running.map((s) => pick(s, ['id'])),
      },
      null,
      2,
    ),
  );
  return { ...u, left };
}

function stop(id) {
  if (id) {
    eas(['simulator:stop', '--id', id, '--non-interactive']);
    console.log(`stopped ${id}`);
    return;
  }
  const { running } = usage();
  for (const s of running) {
    const sid = pick(s, ['id']);
    if (sid) {
      eas(['simulator:stop', '--id', sid, '--non-interactive']);
      console.log(`stopped ${sid}`);
    }
  }
  if (!running.length) console.log('no running sessions');
}

function start(argv) {
  const s = status();
  if (s.running.length)
    die(
      `a session is already running (${s.running.map((r) => pick(r, ['id'])).join(', ')}). Stop it first.`,
    );
  if (s.left < MIN_TO_START)
    die(`only ${s.left} min left of the ${HARD_CAP}-min hard cap this cycle. Ask the founder.`, 3);
  const minutes = Math.min(MAX_SESSION, s.left);
  const passthrough = argv.filter(
    (a) => !a.startsWith('--max-duration-minutes') && !a.startsWith('--max-idle-time-minutes'),
  );
  const args = [
    'simulator:start',
    '--platform',
    'ios',
    '--type',
    'agent-device',
    '--non-interactive',
    '--max-duration-minutes',
    String(minutes),
    '--max-idle-time-minutes',
    String(MAX_IDLE),
    ...passthrough,
  ];
  console.log(
    `starting session capped at ${minutes} min (idle stop ${MAX_IDLE} min); ${s.left} min left before hard cap`,
  );
  process.stdout.write(eas(args));
  console.log('\nREMEMBER: run "node scripts/sim-budget.mjs stop" as soon as you are done.');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'status') status();
else if (cmd === 'start') start(rest);
else if (cmd === 'stop')
  stop(
    rest[rest.indexOf('--id') + 1] && rest.includes('--id')
      ? rest[rest.indexOf('--id') + 1]
      : undefined,
  );
else die('usage: sim-budget.mjs status | start --build-id <id> [--name ..] | stop [--id <id>]', 1);
