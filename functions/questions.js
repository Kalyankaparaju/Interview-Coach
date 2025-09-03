
import fetch from 'node-fetch';
import { getConfig } from './config.js';

const { GROQ_API_KEY } = getConfig();
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';

const DEPRECATED_MODELS = {
    "llama-3.1-70b-versatile": "llama-3.3-70b-versatile"
};
const DEFAULT_MODEL = "llama-3.3-70b-versatile";

const buildPrompt = (company, role, round, jd, resume) => {
    let promptText = `You are an expert interviewer for ${company}. You are conducting a ${round} round interview for a ${role} role. The candidate's resume and job description are below. Generate 3 relevant questions.

Job Description:
---
${jd || 'Not provided.'}
---

Resume:
---
${resume || 'Not provided.'}
---

`;

    if (round.toLowerCase() === 'coding') {
        promptText += `
Generate challenging, LeetCode-style coding problems. For each question, provide a JSON object with these fields EXACTLY:
- "q": (string) The full problem description.
- "title": (string) A short, descriptive title.
- "difficulty": (string) "Easy", "Medium", or "Hard".
- "topics": (string[]) Relevant topics (e.g., "Arrays", "Dynamic Programming").
- "signature": (string) The function signature to implement (e.g., "function solve(nums, target)").
- "constraints": (string[]) A list of constraints (e.g., "1 <= nums.length <= 10^4").
- "example": (object) An object with "input" and "output" fields.
- "edges": (string[]) A list of edge cases to consider.
- "target_complexity": (object) An object with "time" and "space" complexity targets (e.g., "O(n log n)").
`;
    } else {
        promptText += `
For this non-coding round, generate insightful questions. For each question, provide a JSON object with these fields:
- "q": (string) The full question text.
- "keys": (string[]) A list of 3-5 key concepts, technologies, or principles the ideal answer should touch upon.
`;
    }

    return promptText;
};

// Extracts the first valid JSON object from a string that might contain other text.
const extractJson = (text) => {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
        try {
            return JSON.parse(match[0]);
        } catch (e) {
            console.error("Failed to parse extracted JSON:", e);
            return null;
        }
    }
    return null;
};


export const generateQuestions = async (company, role, round, count, jd, resume, model = DEFAULT_MODEL) => {
    if (!GROQ_API_KEY) {
        console.warn("GROQ_API_KEY is not set. Skipping question generation.");
        return { questions: [] };
    }

    let currentModel = DEPRECATED_MODELS[model] || model;
    const systemPrompt = buildPrompt(company, role, round, jd, resume);

    const body = {
        model: currentModel,
        messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Please generate ${count} questions for this round.` }
        ],
        temperature: 0.7,
        n: 1,
        response_format: { type: "json_object" }
    };

    try {
        let response = await fetch(GROQ_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify(body)
        });

        if (!response.ok) {
            const errorBody = await response.json();
            // Retry once if the model is decommissioned
            if (errorBody.error?.code === 'model_decommissioned') {
                console.warn(`Model ${currentModel} is decommissioned. Retrying with ${DEFAULT_MODEL}.`);
                currentModel = DEFAULT_MODEL;
                body.model = currentModel;
                response = await fetch(GROQ_API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}` },
                    body: JSON.stringify(body)
                });
                if (!response.ok) {
                    throw new Error(`Groq API retry failed with status: ${response.status}`);
                }
            } else {
                 throw new Error(`Groq API request failed with status: ${response.status}, body: ${JSON.stringify(errorBody)}`);
            }
        }

        const data = await response.json();
        const content = data.choices[0]?.message?.content;
        if (!content) {
            throw new Error("Empty content from Groq API");
        }
        
        const parsedJson = extractJson(content);
        if (!parsedJson || !parsedJson.questions) {
            console.error("Failed to parse valid JSON with questions from response:", content);
            throw new Error("Invalid or missing JSON in Groq response");
        }
        
        return parsedJson;

    } catch (error) {
        console.error("Error generating questions:", error.message);
        return { questions: [] };
    }
};
