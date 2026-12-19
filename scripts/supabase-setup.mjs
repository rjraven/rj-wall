// Used by 2-supabase.bat. Links this folder to your Supabase project, runs the
// migrations, and writes the PUBLIC project URL + anon/publishable key to .env.local.
// The secret service_role key and the database password are never saved or printed.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";

const SB = ["--yes", "supabase@latest"]; // run the Supabase CLI through npx
const isWin = process.platform === "win32";

/** Quote one command-line word for cmd.exe / sh (our words are simple: names, ids, flags). */
const quoteArg = (a) => (/^[A-Za-z0-9_@./:=+-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);
/** One full command line, so a shell gets no separate argument list (avoids Node's DEP0190 warning). */
const commandLine = (cmd, args) => [cmd, ...args].map(quoteArg).join(" ");

/** Run the Supabase CLI. capture=true keeps the output private (used for keys). */
function supabase(args, { capture = false } = {}) {
  const full = [...SB, ...args];
  const r = spawnSync(isWin ? commandLine("npx.cmd", full) : "npx", isWin ? [] : full, {
    stdio: capture ? ["inherit", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
    shell: isWin,
  });
  return { ok: r.status === 0, out: r.stdout ?? "", err: r.stderr ?? "" };
}

function fail(msg) {
  console.error(`\n[X] ${msg}`);
  process.exit(1);
}

function parseJson(text) {
  const start = text.search(/[[{]/);
  if (start < 0) return null;
  try {
    return JSON.parse(text.slice(start));
  } catch {
    return null;
  }
}

// ---------- 1. log in ----------
console.log("\n[1/5] Checking your Supabase login...");
let list = supabase(["projects", "list", "-o", "json"], { capture: true });
if (!list.ok) {
  console.log("      Not logged in yet. A login LINK appears below: open it in Chrome, click Authorize,");
  console.log("      copy the code it shows, paste it here (right-click pastes) and press Enter.\n");
  if (!supabase(["login", "--no-browser"]).ok) fail("Supabase login did not finish. Run 2-supabase.bat again.");
  list = supabase(["projects", "list", "-o", "json"], { capture: true });
  if (!list.ok) fail("Could not read your Supabase projects. Check your internet and run 2-supabase.bat again.");
}
console.log("      OK - logged in to Supabase.");

// ---------- 2. pick a project ----------
const projects = (parseJson(list.out) ?? []).map((p) => ({
  ref: p.ref ?? p.id,
  name: p.name ?? "(no name)",
  region: p.region ?? "",
}));
if (projects.length === 0) {
  fail("You have no Supabase projects yet. Create one at https://supabase.com/dashboard, wait until it is ready, then run 2-supabase.bat again.");
}
console.log("\n[2/5] Your Supabase projects:\n");
projects.forEach((p, i) => console.log(`   ${i + 1}. ${p.name}   (${p.region}, id ${p.ref})`));
const rl = createInterface({ input: process.stdin, output: process.stdout });
let pick = projects.length === 1 ? 1 : NaN;
while (!(pick >= 1 && pick <= projects.length)) {
  const answer = await rl.question(`\n   Type the number of the project for RJ's Wall (1-${projects.length}) and press Enter: `);
  pick = Number(answer.trim());
}
if (projects.length === 1) console.log(`\n   Only one project found - using "${projects[0].name}".`);
rl.close();
const project = projects[pick - 1];
if (!/^[a-z0-9]{10,40}$/.test(project.ref)) fail("That project id looks wrong. Run 2-supabase.bat again.");

// ---------- 3. link ----------
console.log(`\n[3/5] Linking this folder to "${project.name}"...`);
console.log("      If it asks for your DATABASE PASSWORD, type the one you made when you created");
console.log("      the project and press Enter. (You will not see the letters. It is NOT saved in any file.)\n");
if (!supabase(["link", "--project-ref", project.ref]).ok) {
  fail("Linking failed. Check the password (you can reset it in Supabase: Project Settings > Database), then run 2-supabase.bat again.");
}

// ---------- 4. migrations ----------
console.log("\n[4/5] Creating the posts table, security rules, live feed, photo bucket and sample posts...\n");
if (!supabase(["db", "push", "--linked", "--yes"]).ok) {
  fail("The database setup (db push) failed. Read the message above, then run 2-supabase.bat again. (Running it again is safe.)");
}

// ---------- 5. public keys -> .env.local ----------
console.log("\n[5/5] Saving the PUBLIC project URL and key to .env.local...");
const keysRes = supabase(["projects", "api-keys", "--project-ref", project.ref, "-o", "json"], { capture: true });
const keys = keysRes.ok ? parseJson(keysRes.out) : null;
if (!Array.isArray(keys)) fail("Could not read the project's API keys. Run 2-supabase.bat again.");

const jwtRole = (k) => {
  try {
    return JSON.parse(Buffer.from(k.split(".")[1], "base64url").toString("utf8")).role;
  } catch {
    return null;
  }
};
const isSecret = (k) =>
  /secret|service/i.test(`${k.name} ${k.type ?? ""}`) ||
  String(k.api_key ?? "").startsWith("sb_secret_") ||
  jwtRole(String(k.api_key ?? "")) === "service_role";

const safe = keys.filter((k) => k.api_key && !isSecret(k));
const chosen =
  safe.find((k) => k.type === "publishable" || String(k.api_key).startsWith("sb_publishable_")) ??
  safe.find((k) => k.name === "anon" && jwtRole(String(k.api_key)) === "anon");
if (!chosen) fail("No public (anon / publishable) key was found for this project.");
// Final guard: never write a secret.
const value = String(chosen.api_key);
if (value.startsWith("sb_secret_") || jwtRole(value) === "service_role") fail("Refusing to save a secret key.");

const vars = {
  NEXT_PUBLIC_SUPABASE_URL: `https://${project.ref}.supabase.co`,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: value,
};
const lines = existsSync(".env.local") ? readFileSync(".env.local", "utf8").split(/\r?\n/) : [];
const kept = lines.filter((l) => l.trim() && !Object.keys(vars).some((k) => l.startsWith(`${k}=`)));
const out = [
  "# Made by 2-supabase.bat. PUBLIC values only. Never commit this file.",
  ...kept.filter((l) => !l.startsWith("# Made by 2-supabase.bat")),
  ...Object.entries(vars).map(([k, v]) => `${k}=${v}`),
  "",
].join("\r\n");
writeFileSync(".env.local", out);

console.log(`      OK - saved to .env.local:`);
console.log(`        NEXT_PUBLIC_SUPABASE_URL=${vars.NEXT_PUBLIC_SUPABASE_URL}`);
console.log(`        NEXT_PUBLIC_SUPABASE_ANON_KEY=${value.slice(0, 14)}... (${chosen.type ?? chosen.name} key, safe for the browser)`);
console.log("      The secret service_role key and your database password were NOT saved.");
