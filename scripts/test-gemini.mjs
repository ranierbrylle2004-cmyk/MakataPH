// Quick local test — set GEMINI_API_KEY in env before running:
//   $env:GEMINI_API_KEY="your-key"; node scripts/test-gemini.mjs

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("Set GEMINI_API_KEY");
  process.exit(1);
}

const models = [
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
  "gemini-1.5-flash-latest",
  "gemini-2.5-flash-preview-05-20",
];

for (const model of models) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Say hi in one word." }] }],
    }),
  });
  const text = await res.text();
  console.log(model, res.status, text.slice(0, 120));
}
