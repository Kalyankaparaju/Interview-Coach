
# Interview Coach AI

This is a production-ready web app built with Firebase and vanilla web technologies, as specified.

## Tech Stack

- **Frontend**: Vanilla HTML, CSS, and JavaScript. No build step required.
- **Backend**: Firebase Cloud Functions (Node.js 20, ESM) with Express.
- **Database**: Firestore (Native Mode).
- **Hosting**: Firebase Hosting with SPA rewrites.
- **External APIs**:
    - Groq for AI-powered question generation (optional).
    - DuckDuckGo for scraping interview round information.

## Features

- **ATS Checker**: Analyzes a job description and resume to provide a match score and skill gap analysis.
- **Interview Planner**: Discovers common interview rounds for a given company and role by scraping web results.
- **Interview Simulator**:
    - Timed 30-minute rounds.
    - **Coding Rounds**: In-browser Python code execution using Skulpt.
    - **Non-Coding Rounds**: Voice-to-text input for answers using the Web Speech API.
    - Live scoring based on answer quality.
- **Data Persistence**: Saves interview attempts and answers to Firestore, associated with a user or session.

## Setup & Deployment

Follow these steps to set up and deploy your own instance of Interview Coach.

### 1. Prerequisites
- Node.js (v20 or later)
- `npm` or your preferred package manager
- Install Firebase CLI globally:
  ```bash
  npm install -g firebase-tools
  ```

### 2. Firebase Project Setup
1. Create a new project in the [Firebase Console](https://console.firebase.google.com/).
2. In your local project directory, log in to Firebase:
   ```bash
   firebase login
   ```
3. Initialize Firebase in your project. Select your newly created project when prompted.
   ```bash
   # This project is already initialized. If starting fresh, you would run:
   # firebase init firestore
   # firebase init hosting
   # firebase init functions
   ```
   This repository is already configured with the necessary `firebase.json` and `firestore.rules`.

### 3. Configure API Keys (Optional)

This app uses the Groq API for generating interview questions. If you want to enable this feature, you must set your API key in the Firebase Functions configuration.

1. Get a free API key from [Groq](https://console.groq.com/keys).
2. Set the key in your Firebase environment. **Replace `YOUR_KEY` with your actual key.**
   ```bash
   firebase functions:config:set groq.key="YOUR_KEY"
   ```
   If you do not set this key, the question generation feature will be disabled, but the rest of the app will work.

### 4. Deploy the Application
1. **Install Function Dependencies**:
   Navigate to the `functions` directory and install the npm packages.
   ```bash
   cd functions
   npm install
   cd ..
   ```

2. **Deploy to Firebase**:
   Run the deploy command from the root of the project. This will deploy Hosting, Functions, and Firestore rules.
   ```bash
   firebase deploy
   ```

After deployment, Firebase will provide you with a Hosting URL where your application is live.

## Local Emulation

You can run the entire application locally using the Firebase Emulator Suite.

1. **Start the Emulators**:
   From the root of your project, run:
   ```bash
   firebase emulators:start
   ```
2. The emulators will start, and you can access the web app at `http://localhost:5000` (or the port specified in the emulator UI). The Functions will be available, and data will be stored in the local Firestore emulator.
