# SignBridge AI

> An open-source, two-way AI-powered sign language translation prototype focusing on Indian Sign Language (ISL).

---

## 🌟 Overview & Vision

**SignBridge AI** is an accessibility project designed to bridge the communication gap between the Deaf and hard-of-hearing community and the hearing world.

### Two-Way Communication Channels:
1. **Direction A (Sign Language → Text/Speech):**
   - Captures sign language gestures through the user's webcam.
   - Extracts landmarks for hands, body pose, and facial expressions (MediaPipe).
   - Converts recognized signs into readable text and synthesized speech.
2. **Direction B (Text/Speech → Sign Language):**
   - Accepts typed text or speech input.
   - Parses phrases into Indian Sign Language (ISL) grammatical order (Subject-Object-Verb).
   - Displays corresponding visual sign demonstrations and animated signing.

---

## 🏗️ Technology Stack

- **Frontend Core:** [React 18](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Build Tool:** [Vite](https://vite.dev/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Camera Stream:** Browser `navigator.mediaDevices.getUserMedia`
- **Vision & AI Architecture (Upcoming Milestones):** MediaPipe Vision & client-side inference

---

## 🚀 How to Run the Project

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).

### 1. Install dependencies
```bash
npm install
```

### 2. Start the development server
```bash
npm run dev
```

### 3. Open in your browser
Open your web browser and navigate to:
```
http://localhost:5173
```

### 4. Build for production
```bash
npm run build
```

---

## 📁 Project Structure

```
sign-ai/
├── public/                 # Static assets
├── src/
│   ├── components/         # Reusable UI components
│   │   ├── common/         # Header, Footer, LanguageSelector, StatusBadge
│   │   ├── sign-to-text/   # CameraFeed, RecognitionOutput
│   │   ├── text-to-sign/   # TextInputPanel, SignDisplayPlaceholder
│   │   └── ui/             # Reusable UI primitives (Button, etc.)
│   ├── config/             # Declarative configurations
│   │   ├── languages.ts    # Supported sign languages (ISL active, ASL/BSL planned)
│   │   └── roadmap.ts      # Project development milestones
│   ├── pages/              # Main view screens
│   │   ├── HomePage.tsx
│   │   ├── SignToTextPage.tsx
│   │   ├── TextToSignPage.tsx
│   │   └── AboutPage.tsx
│   ├── services/           # Decoupled AI & vision service boundaries
│   │   └── ai/
│   │       ├── types.ts    # Type contracts for landmark & recognition models
│   │       └── README.md   # Architectural boundary notes
│   ├── types/              # Global TypeScript interfaces
│   ├── App.tsx             # Root component with routing
│   ├── index.css           # Tailwind CSS directives
│   └── main.tsx            # React application entry point
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts
```

---

## 🛡️ Privacy & Philosophy

- **100% Client-Side Video Processing:** Video streams are kept local in the browser and never transmitted to any external server.
- **Zero Cost Development:** No subscriptions, paid tokens, or proprietary API keys.
- **No Fake AI:** We do not fabricate mocked recognition results.
