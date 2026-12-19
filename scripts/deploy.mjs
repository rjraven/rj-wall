// Deploys to Vercel PRODUCTION, finds the short *.vercel.app link,
// and saves both links (GitHub + live site) to LINKS.txt.
// Used by 4-publish.bat and 5-update.bat.  Run:  node scripts/deploy.mjs [--open] [--readme]
import { spawn, execSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const OPEN = process.argv.includes("--open");
const README = process.argv.includes("--readme");
const env = { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" };
const stripAnsi = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");

/** Quote one command-line word for cmd.exe / sh (our words are simple: names, ids, flags). */
const quoteArg = (a) => (/^[A-Za-z0-9_@./:=+-]+$/.test(a) ? a : `"${String(a).replace(/"/g, '""')}"`);
/** One full command line, so a shell gets no separate argument list (avoids Node's DEP0190 warning). */
const commandLine = (cmd, args) => [cmd, ...args].map(quoteArg).join(" ");

/** Run a command, show its output live, and also return it as text. */
function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(commandLine(cmd, args), { shell: true, env });
    let out = "";
    child.stdout.on("data", (d) => { out += d; process.stdout.write(d); });
    child.stderr.on("data", (d) => { out += d; process.stderr.write(d); });
    child.on("close", (code) => resolve({ code, out: stripAnsi(out) }));
  });
}

function quiet(cmd) {
  try {
    return stripAnsi(execSync(`${cmd} 2>&1`, { env, stdio: ["ignore", "pipe", "pipe"] }).toString()).trim();
  } catch (e) {
    return stripAnsi(`${e.stdout ?? ""}${e.stderr ?? ""}`);
  }
}

const vercelUrls = (text) => [...new Set(text.match(/https:\/\/[a-z0-9.-]+\.vercel\.app/gi) ?? [])];

console.log("\nDeploying to Vercel (production)...\n");
const deploy = await run("vercel", ["--prod", "--yes"]);
if (deploy.code !== 0) {
  console.error("\n[X] Vercel deploy failed. Read the message above.");
  process.exit(1);
}

// Vercel prints e.g. "Production  https://<project>-<hash>-<team>.vercel.app"
// and "Aliased     https://<project>.vercel.app" (with or without a colon).
const pick = (label) =>
  deploy.out.match(new RegExp(`${label}:?\\s+(https://[a-z0-9.-]+\\.vercel\\.app)`, "i"))?.[1] ?? "";
const deploymentUrl = pick("Production");
const aliasedUrl = pick("Aliased");

let candidates = vercelUrls(deploy.out);
if (!aliasedUrl && deploymentUrl) {
  console.log("\nLooking up the short production link...");
  candidates = [...new Set([...candidates, ...vercelUrls(quiet(`vercel inspect ${deploymentUrl}`))])];
}
// Short production link = the "Aliased" one, else the shortest alias that is
// not the unique deployment URL and not a git-branch alias.
const shortUrl =
  aliasedUrl ||
  candidates
    .filter((u) => u !== deploymentUrl && !/-git-/.test(u))
    .sort((a, b) => a.length - b.length)[0] ||
  deploymentUrl;

const githubUrl = quiet("gh repo view --json url -q .url").split(/\s+/)[0] || "";
const github = githubUrl.startsWith("https://github.com/") ? githubUrl : "(not found - run 4-publish.bat first)";

const text = [
  "RJ's Wall - links",
  "",
  `Live site (production): ${shortUrl || "(not found)"}`,
  `GitHub repo (public):   ${github}`,
  "",
  `Saved: ${new Date().toLocaleString()}`,
  "",
].join("\r\n");
writeFileSync("LINKS.txt", text);

// Put the live link into README.md (between the LIVE-LINK markers).
if (README && shortUrl && existsSync("README.md")) {
  const md = readFileSync("README.md", "utf8");
  const updated = md.replace(
    /<!-- LIVE-LINK -->[\s\S]*?<!-- \/LIVE-LINK -->/,
    `<!-- LIVE-LINK -->\n**Live demo:** ${shortUrl}\n<!-- /LIVE-LINK -->`,
  );
  if (updated !== md) writeFileSync("README.md", updated);
}

console.log("\n==============================================================");
console.log(` LIVE SITE : ${shortUrl}`);
console.log(` GITHUB    : ${github}`);
console.log(" (also saved in LINKS.txt)");
console.log("==============================================================\n");

if (OPEN && process.platform === "win32") {
  for (const u of [shortUrl, githubUrl]) if (u.startsWith("https://")) execSync(`start "" "${u}"`, { shell: "cmd.exe" });
}
