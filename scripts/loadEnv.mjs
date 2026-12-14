/*
  The app (Next.js) reads the file .env.local by itself. That is where GROQ_API_KEY lives.
  A plain script does not, so every script that talks to Groq starts with:  import "./loadEnv.mjs";
  (Run the scripts from the project folder, like:  node scripts/rate-openings.mjs <jobId>)
*/
try {
  process.loadEnvFile(".env.local");
} catch {
  // There is no .env.local yet. The step that needs the key says what is missing.
}
