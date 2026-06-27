const dotenv = require('dotenv');
dotenv.config();

const { generateAIResponse, generateAIQuiz, generateRevisionPlan } = require('./services/openai');

async function runTests() {
  console.log("=========================================");
  console.log("Testing generateAIResponse fallback...");
  try {
    // This will try OpenAI first (which will fail due to the quota limit) and seamlessly fall back to Groq!
    const replyText = await generateAIResponse("Suggest me top 10 colleges", []);
    console.log("Success! Reply Content:\n", replyText);
  } catch (error) {
    console.error("generateAIResponse failed:", error);
  }

  console.log("=========================================");
  console.log("Testing generateAIQuiz fallback...");
  try {
    const quiz = await generateAIQuiz("Computer Science", ["Algorithms"], [], [], 50);
    console.log("Success! Quiz Content:\n", JSON.stringify(quiz, null, 2));
  } catch (error) {
    console.error("generateAIQuiz failed:", error);
  }

  console.log("=========================================");
  console.log("Testing generateRevisionPlan fallback...");
  try {
    const plan = await generateRevisionPlan("Computer Science", ["Algorithms"], ["OOP"], [], null, 50);
    console.log("Success! Revision Plan Content:\n", JSON.stringify(plan, null, 2));
  } catch (error) {
    console.error("generateRevisionPlan failed:", error);
  }
}

runTests();
