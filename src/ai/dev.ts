
'use server';
import { config } from 'dotenv';
config();

import '@/ai/flows/analyze-ats-score.ts';
import '@/ai/flows/generate-performance-report.ts';
import '@/ai/flows/evaluate-voice-answer.ts';
import '@/ai/flows/predict-interview-rounds.ts';
import '@/ai/flows/generate-interview-question.ts';
import '@/ai/flows/evaluate-code-challenge.ts';
