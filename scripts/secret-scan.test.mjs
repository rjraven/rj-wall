import { describe, expect, it } from "vitest";
import { scanFileName, scanText } from "./secret-scan.mjs";

// Fake secrets are built at runtime so this test file itself never looks like it holds one.
const seg = (n) => "A".repeat(n);
const fakeJwt = ["ey" + "J" + seg(20), "ey" + "J" + seg(20), seg(30)].join(".");

describe("secret scan: text", () => {
  it("finds a Supabase/JWT key", () => {
    expect(scanText("a.ts", `const k = "${fakeJwt}";`)).toHaveLength(1);
  });

  it("finds new-style Supabase keys", () => {
    expect(scanText("a.ts", "sb_" + "secret_" + seg(24))[0].kind).toMatch(/secret/);
    expect(scanText("a.ts", "sb_" + "publishable_" + seg(24))[0].kind).toMatch(/publishable/);
  });

  it("finds a database URL with a password", () => {
    expect(scanText("a.txt", "postgres" + "ql://postgres:hunter22@db.x.supabase.co:5432/postgres")).not.toHaveLength(0);
  });

  it("finds password assignments and GitHub tokens", () => {
    expect(scanText("a.txt", "pass" + "word = SuperSecret123")).not.toHaveLength(0);
    expect(scanText("a.txt", "gh" + "p_" + seg(36))).not.toHaveLength(0);
  });

  it("finds a filled-in key variable", () => {
    expect(scanText(".env.example", "NEXT_PUBLIC_SUPABASE_ANON_KEY=" + seg(40))).not.toHaveLength(0);
  });

  it("allows normal text, empty example variables and words like 'password'", () => {
    const ok = [
      "NEXT_PUBLIC_SUPABASE_URL=",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY=",
      "Never use the service_role key or the database password in any file.",
      'echo   If it asks for the database password, type it (it is not saved).',
      "const url = process.env.NEXT_PUBLIC_SUPABASE_URL;",
    ].join("\n");
    expect(scanText("README.md", ok)).toEqual([]);
  });

  it("reports the line number, never the secret value", () => {
    const [p] = scanText("a.ts", `line one\nconst k = "${fakeJwt}";`);
    expect(p.line).toBe(2);
    expect(JSON.stringify(p)).not.toContain(fakeJwt);
  });
});

describe("secret scan: file names", () => {
  it("blocks .env files, .vercel and supabase/.temp", () => {
    expect(scanFileName(".env.local")).toHaveLength(1);
    expect(scanFileName(".env")).toHaveLength(1);
    expect(scanFileName(".vercel/project.json")).toHaveLength(1);
    expect(scanFileName("supabase/.temp/project-ref")).toHaveLength(1);
  });

  it("allows .env.example and normal files", () => {
    expect(scanFileName(".env.example")).toEqual([]);
    expect(scanFileName("supabase/migrations/001.sql")).toEqual([]);
    expect(scanFileName("app/page.tsx")).toEqual([]);
  });
});
