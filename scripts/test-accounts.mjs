/*
  Makes the four test accounts, one for each plan, or puts them back to new: nothing used and the welcome pop-up not yet seen.
      node scripts/test-accounts.mjs
  Their sign-in details are written to storage/test-accounts.txt, which stays on this computer. They are real accounts in the
  Supabase project of .env.local, which the live site uses too, so keep the file private.
*/
import "./loadEnv.mjs";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { adminSupabase } from "../src/features/library/videos.js";

const FILE = "storage/test-accounts.txt";
const ACCOUNTS = ["free", "starter", "creator", "studio"].map((plan) => ({ plan, email: `test-${plan}@example.com` }));

const db = adminSupabase();
const ok = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

// one password for all four, kept from the last run
const password = (await readFile(FILE, "utf8").catch(() => "")).match(/^Password: (\S+)$/m)?.[1] ?? randomBytes(9).toString("base64url");

const people = ok(await db.from("profiles").select("id, email").in("email", ACCOUNTS.map(({ email }) => email)));
for (const { plan, email } of ACCOUNTS) {
  let id = people.find((person) => person.email === email)?.id;
  if (id) ok(await db.auth.admin.updateUserById(id, { password, user_metadata: { welcomed: null } }));
  else id = ok(await db.auth.admin.createUser({ email, password, email_confirm: true })).user.id;
  ok(await db.from("usage").delete().eq("owner_id", id));
  ok(await db.from("profiles").update({ plan }).eq("id", id));
  console.log(`${email.padEnd(28)} plan: ${plan}`);
}

await mkdir("storage", { recursive: true });
await writeFile(FILE, `${ACCOUNTS.map(({ plan, email }) => `${plan.padEnd(8)} ${email}`).join("\n")}\nPassword: ${password}\n`);
console.log(`Sign-in details: ${FILE}`);
