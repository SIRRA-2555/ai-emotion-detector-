const Groq = require('groq-sdk');

const apiKey = process.env.GROQ_API_KEY;

if (!apiKey) {
  console.error("Missing GROQ_API_KEY environment variable.");
  process.exit(1);
}

const groq = new Groq({ apiKey });

async function test() {
  try {
    console.log("Testing Groq API Key...");
    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: "Hello" }],
    });
    console.log("Success! Response:", response.choices[0].message.content);
  } catch (error) {
    console.error("Groq API Key test failed:", error.message || error);
  }
}

test();
