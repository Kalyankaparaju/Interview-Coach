
import { https } from 'firebase-functions';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import express from 'express';
import cors from 'cors';

import { getConfig } from './config.js';
import { analyze } from './ats.js';
import { discoverRounds } from './rounds.js';
import { generateQuestions } from './questions.js';

if (getApps().length === 0) {
    initializeApp();
}

const db = getFirestore();
const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// API Routes
app.get('/health', (req, res) => {
    const config = getConfig();
    res.json({
        ok: true,
        ts: new Date().toISOString(),
        config: {
            groq: !!config.GROQ_API_KEY
        }
    });
});

app.post('/ats', (req, res) => {
    const { jd, resume } = req.body;
    if (!jd || !resume) {
        return res.status(400).json({ error: 'Missing jd or resume in request body' });
    }
    const analysis = analyze(jd, resume);
    res.json(analysis);
});

app.get('/rounds', async (req, res) => {
    const { company, role } = req.query;
    if (!company || !role) {
        return res.status(400).json({ error: 'Missing company or role query parameters' });
    }
    const result = await discoverRounds(company, role);
    res.json(result);
});

app.post('/questions', async (req, res) => {
    const { company, role, round, count = 3, jd, resume, model } = req.body;
    if (!company || !role || !round) {
        return res.status(400).json({ error: 'Missing company, role, or round in request body' });
    }
    const questions = await generateQuestions(company, role, round, count, jd, resume, model);
    res.json(questions);
});

app.post('/attempt/start', async (req, res) => {
    const { uid, sessionId, company, role, plannedRounds } = req.body;
    if ((!uid && !sessionId) || !company || !role || !plannedRounds) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
        const attemptData = {
            company,
            role,
            roundsPlanned: plannedRounds,
            createdAt: FieldValue.serverTimestamp(),
            results: {},
            totalScore: 0,
        };
        if (uid) attemptData.uid = uid;
        if (sessionId) attemptData.sessionId = sessionId;

        const docRef = await db.collection('attempts').add(attemptData);
        res.status(201).json({ attemptId: docRef.id });
    } catch (error) {
        console.error("Error starting attempt:", error);
        res.status(500).json({ error: "Could not start attempt" });
    }
});

app.post('/attempt/answer', async (req, res) => {
    const { attemptId, round, question, answerText, score } = req.body;
    if (!attemptId || !round || !question || answerText === undefined || score === undefined) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
        const answerData = {
            round,
            question,
            answerText,
            score,
            createdAt: FieldValue.serverTimestamp()
        };
        await db.collection('attempts').doc(attemptId).collection('answers').add(answerData);
        res.status(201).json({ success: true });
    } catch (error) {
        console.error("Error saving answer:", error);
        res.status(500).json({ error: "Could not save answer" });
    }
});

app.post('/attempt/finish', async (req, res) => {
    const { attemptId } = req.body;
    if (!attemptId) {
        return res.status(400).json({ error: 'Missing attemptId' });
    }
    try {
        const attemptRef = db.collection('attempts').doc(attemptId);
        const attemptDoc = await attemptRef.get();
        if (!attemptDoc.exists) {
            return res.status(404).json({ error: 'Attempt not found' });
        }
        
        const answersSnapshot = await attemptRef.collection('answers').get();
        const answers = answersSnapshot.docs.map(doc => doc.data());
        
        const totalScore = answers.reduce((sum, ans) => sum + ans.score, 0);
        const durationSeconds = (FieldValue.serverTimestamp().seconds - attemptDoc.data().createdAt.seconds);

        await attemptRef.update({
            totalScore,
            durationSeconds,
            finishedAt: FieldValue.serverTimestamp()
        });

        res.json({
            success: true,
            totalScore,
            durationSeconds,
            answersCount: answers.length
        });
    } catch (error) {
        console.error("Error finishing attempt:", error);
        res.status(500).json({ error: "Could not finish attempt" });
    }
});

export const api = https.onRequest(app);
