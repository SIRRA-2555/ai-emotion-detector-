# Sentira AI: Emotion-Adaptive Voice Tutor

Sentira AI is a state-of-the-art, full-stack, voice-first tutoring application. Combining browser-level voice streaming and mathematical sine visualizers with Node.js, Mongoose, and a dual-fallback OpenAI integration, it listens to students, detects emotional states (Confused, Frustrated, Happy, Confident, Neutral), and adjusts its pedagogical response pace, tone, and complexity level dynamically.

---

## 🌟 Key Features

1. **Natural Voice Conversations**: Continuous dialog using speech-to-text transcription via the **OpenAI Whisper API**.
2. **Adaptive Pedagogical AI Response**: Formulates targeted educational responses using **GPT-4o-mini** which dynamically shifts explanation style based on user emotion.
3. **Multi-Channel Text-To-Speech**: Synthesizes responses using **OpenAI TTS** with high-fidelity, or falls back to native local browser **Web Speech Synthesis** with speed modulation based on confusion/frustration.
4. **Sleek Glassmorphism Dashboard**: Fully features analytics tracking Mastery, streaks, XP scores, and daily progress curves.
5. **Interactive AI Quizzes**: Auto-generates customized 5-question multiple-choice reviews targeting the student's recorded weak topics.
6. **Double-Safety Fallback Engine**: Fully playable locally without active OpenAI API keys by triggering deep rule-based emotion heuristics.

---

## 📂 Project Structure

```text
ai-emotion-detector/
├── backend/
│   ├── config/db.js          # Mongoose connection
│   ├── middleware/auth.js    # JWT verifying middleware
│   ├── models/               # Schemas: User, ChatHistory, EmotionLog, Progress
│   ├── routes/               # APIs: auth, tutor, dashboard
│   ├── services/openai.js    # Whisper, GPT and TTS services with simulation fallbacks
│   ├── server.js             # Core Express listener
│   └── .env                  # Port, connection URLs, and API Keys
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable Navbar, GlassCard, Protective Wrapper, VoiceWave
│   │   ├── context/          # Stateful Auth Provider context
│   │   ├── pages/            # View pages: Landing, Login, Tutor, Dashboard, Profile
│   │   ├── services/api.js   # Centralized fetch networking
│   │   ├── index.css         # Glassmorphism Tailwind themes & scrollbars
│   │   └── App.jsx           # Client router
│   ├── tailwind.config.js    # Theme scan directories
│   └── postcss.config.js     # PostCSS compile plugins
└── README.md
```

---

## 🚀 Setup & Execution Guide

### Prerequisites
- Node.js (v18+)
- Local MongoDB instance or MongoDB Atlas Connection String.

### Backend Setup
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Make sure dependencies are installed:
   ```bash
   npm install
   ```
3. Copy or create `.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
4. Customize environment keys:
   - `MONGO_URI`: Specify your database address (e.g. `mongodb://localhost:27017/emotion-tutor`).
   - `JWT_SECRET`: Any random password string.
   - `OPENAI_API_KEY`: Provide your OpenAI developer key (optional - leave blank to play in rule-based sandbox mode).
5. Spin up the backend API:
   ```bash
   npm run dev
   ```
   *The backend server starts on [http://localhost:5000](http://localhost:5000).*

### Frontend Setup
1. Open a new terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Make sure dependencies are installed:
   ```bash
   npm install
   ```
3. Boot up the Vite developer client:
   ```bash
   npm run dev
   ```
   *The developer client opens at [http://localhost:5173](http://localhost:5173).*

---

## ⚙️ Secure Client API Override (No Env Configuration Needed)
To test high-fidelity OpenAI speech streaming without updating server-side `.env` files, simply navigate to the **Profile** page in Sentira AI UI. There is an input called **"Secure Client API Credentials"** which saves your API Key *purely in your local browser storage*. The API client will automatically attach it to outbound headers to unlock full Speech synthesis instantly!

---

## 🐳 Deployment Blueprint

### Backend Deployment (Render or Railway)
1. Commit your codebase to a remote GitHub repository.
2. In **Render**, create a new **Web Service** connected to your repository.
3. Configure the environment:
   - **Environment**: `Node`
   - **Build Command**: `cd backend && npm install`
   - **Start Command**: `cd backend && node server.js`
4. Add the required environment variables in the Render dashboard:
   - `MONGO_URI` (Use a hosted MongoDB instance like MongoDB Atlas)
   - `JWT_SECRET`
   - `OPENAI_API_KEY`

### Frontend Deployment (Vercel)
1. In the **Vercel** dashboard, click **Add New Project** and connect to your repository.
2. Configure build configurations:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Hit **Deploy**. Vercel will build and serve your static asset routes globally.
