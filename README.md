# NEXUS AI — Your Intelligent Study Companion

NEXUS AI is a full-stack AI-powered university study workspace built with React, Tailwind CSS, Express.js, Mongoose/MongoDB, and the Gemini API. Students can upload lecture PDFs, organize smart notes, chat with a bilingual AI tutor (English & Somali), generate structured study summaries, take timed AI-generated quizzes, practice 3D active-recall flashcards, and track learning progress over time.

## Key Features

- **Landing Page & Authentication**: Responsive marketing landing page, student registration, login, and 6-digit recovery code password reset.
- **Student Dashboard**: Study hours, uploaded documents, completed quizzes, average score, weekly activity chart, recent activity feed, and manual study session logging.
- **Bilingual AI Tutor**: Real-time chat supporting English and Somali, persistent conversation history, suggested academic questions, and optional grounding in any uploaded Smart Note/PDF.
- **Smart Notes & PDF Processing**: Upload `.pdf`, `.txt`, and `.md` files (parsed server-side via `pdf-parse`), organize notes into course folders, search, preview, rename, and delete.
- **AI Summarizer**: Generate short or detailed summaries in English or Somali with extracted key concepts, technical definitions, revision notes, clipboard copy, and `.md` download.
- **Quiz Generator**: Create timed Multiple Choice and True/False quizzes with adjustable difficulty, instant grading, correct answer review, explanations, and saved attempt history.
- **3D Flashcards**: Generate decks automatically from lecture notes with interactive 3D card flip animations, mastery tracking (`new`, `learning`, `mastered`), and deck progress bars.
- **Progress Analytics**: Weekly & monthly study activity charts, quiz score progression, activity breakdown, and learning streak counter.
- **Settings**: Profile editing, password updates, Dark/Light theme toggle, default AI language, notification preferences, and account deletion.

## Architecture

```text
├── server.ts                        # Express + Vite full-stack server (port 3000)
├── src/
│   ├── App.tsx                      # React Router & protected route guards
│   ├── index.css                    # Tailwind CSS v4 + dark variant + 3D flip styles
│   ├── backend/
│   │   ├── config/                  # Environment & MongoDB/local repository connection
│   │   ├── models/                  # Mongoose schemas (User, Document, Conversation, etc.)
│   │   ├── middleware/              # JWT auth middleware & Multer upload validation
│   │   ├── services/                # Gemini AI & PDF text extraction services
│   │   ├── controllers/             # REST API controllers
│   │   └── routes/                  # Express API router (/api/*)
│   └── frontend/
│       ├── components/              # Layout shell, BrandMark, Modal, Skeletons
│       ├── contexts/                # AuthContext & ToastContext
│       ├── pages/                   # Landing, Auth, Dashboard & all study tools
│       ├── services/                # API client with in-memory Bearer + HttpOnly session
│       └── types/                   # Shared TypeScript interfaces
```

## Installation & Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and set your secrets:
   - `GEMINI_API_KEY`: Required for AI Tutor, Summarizer, Quiz Generator, and Flashcards.
   - `MONGODB_URI` *(optional)*: MongoDB connection string. If omitted, NEXUS AI automatically persists data locally in `./data/nexus-store.json`.
   - `JWT_SECRET` *(optional)*: Signing secret for session JWTs (falls back to a runtime random secret when omitted).

3. **Run in development**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build and run in production**:
   ```bash
   npm run build
   npm run start
   ```
