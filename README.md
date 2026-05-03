# Fixora AI Code Editor

Fixora is a premium, AI-powered code editor built with React, Express, and Grok (xAI). It features real-time code analysis, automated AI fixes, and multi-language execution support (JavaScript, TypeScript, Java, Python, C, C++).

## 🚀 Features

- **Multi-Language Support**: Full diagnostics and execution for JS, TS, Java, Python, C, and C++.
- **AI-Powered Fixes**: Real-time code analysis and automated correction suggestions via Grok.
- **Dynamic Dashboard**: Track your coding activity, download detailed session reports as PDFs.
- **Premium UI**: Modern, responsive design with glassmorphism, dark mode, and smooth animations.
- **File Portability**: Easily import code from local files and export session results.

## 🛠️ Tech Stack

- **Frontend**: React, Tailwind CSS, Monaco Editor, Zustand, Lucide React, jsPDF.
- **Backend**: Node.js, Express, MongoDB (Mongoose), Grok (xAI) API.
- **Deployment**: Optimized for production with compression, helmet security, and static asset serving.

## 📦 Getting Started

### Prerequisites

- Node.js (v18+)
- MongoDB Atlas or local MongoDB instance
- Grok (xAI) API Key

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/fixora-ai-editor.git
   cd fixora-ai-editor
   ```

2. Install all dependencies:
   ```bash
   npm run install:all
   ```

3. Configure Environment Variables:
   Create a `.env` file in the `backend/` directory:
   ```env
   MONGO_URI=your_mongodb_uri
    XAI_API_KEY=your_xai_key
    XAI_MODEL=grok-2-latest
   JWT_SECRET=your_secret
   API_PORT=8787
   ```

### Running Locally

To start both the frontend and backend in development mode:
```bash
npm run dev
```

### Production Build

To build the frontend and prepare the backend for production:
```bash
npm run build
npm start
```

## 📝 License

Distributed under the MIT License.

//vido link
// https://go.screenpal.com/watch/cOhefbnOPsP
