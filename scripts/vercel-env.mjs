// Used by 4-publish.bat. Copies the two PUBLIC Supabase settings from .env.local to
// Vercel (production), so the live site can reach the database.
// "vercel link" can rewrite .env.local, so 4-publish.bat makes .env.backup.local first;
// this script puts the Supabase lines back and then deletes that backup.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const NAMES = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];
const isWin = process.platform === "win32";

function readEnv(file) {
  const vars = {};
  if (!existsSync(file)) return vars;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
  }
  return vars;
}

const local = readEnv(".env.local");
const backup = readEnv(".env.backup.local");
const values = Object.fromEntries(NAMES.map((n) => [n, local[n] || backup[n] || ""]));

const missing = NAMES.filter((n) => !values[n]);
if (missing.length) {
  console.error(`\n[X] ${missing.join(" and ")} not found in .env.local. Run 2-supabase.bat first.`);
  process.exit(1);
}
if (values.NEXT_PUBLIC_SUPABASE_ANON_KEY.startsWith("sb_secret_")) {
  console.error("\n[X] .env.local holds a SECRET key. Run 2-supabase.bat again to get the public key.");
  process.exit(1);
}

// Put the Supabase lines back into .env.local if "vercel link" removed them.
const text = existsSync(".env.local") ? readFileSync(".env.local", "utf8") : "";
const add = NAMES.filter((n) => !local[n]).map((n) => `${n}=${values[n]}`);
if (add.length) writeFileSync(".env.local", `${text.replace(/\s*$/, "")}\r\n${add.join("\r\n")}\r\n`);
if (existsSync(".env.backup.local")) rmSync(".env.backup.local");

/** Quote one command-line word for cmd.exe / sh (our words are simple: names, ids, flags). */
const quoteArg = (a) => (/^[A-Za-z0-9_@./:=+-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);
/** One full command line, so a shell gets no separate argument list (avoids Node's DEP0190 warning). */
const commandLine = (cmd, args) => [cmd, ...args].map(quoteArg).join(" ");

function vercel(args, input) {
  return spawnSync(isWin ? commandLine("vercel.cmd", args) : "vercel", isWin ? [] : args, {
    input,
    encoding: "utf8",
    shell: isWin,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  });
}

for (const name of NAMES) {
  vercel(["env", "rm", name, "production", "--yes"]); // remove an old value, if any
  const r = vercel(["env", "add", name, "production"], values[name]);
  if (r.status !== 0) {
    console.error(`\n[X] Could not add ${name} to Vercel:\n${(r.stderr || r.stdout || "").slice(0, 400)}`);
    process.exit(1);
  }
  console.log(`      OK - ${name} added to Vercel (production).`);
}
