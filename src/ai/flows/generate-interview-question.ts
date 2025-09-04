
'use server';

/**
 * @fileOverview Generates interview questions in a conversational manner.
 *
 * - generateInterviewQuestion - A function that generates the next interview question.
 * - GenerateInterviewQuestionInput - The input type for the generateInterviewQuestion function.
 * - GenerateInterviewQuestionOutput - The return type for the generateInterviewQuestion function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ConversationHistorySchema = z.object({
  question: z.string(),
  answer: z.string(),
  evaluation: z
    .object({
      score: z.number(),
      feedback: z.string(),
      competencyLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']),
    })
    .optional(),
});

const GenerateInterviewQuestionInputSchema = z.object({
  company: z.string().describe('The name of the company.'),
  role: z.string().describe('The role being interviewed for.'),
  round: z.string().describe('The current interview round type (e.g., "Technical", "Behavioral").'),
  language: z.string().describe('The programming language for a coding round.').optional(),
  jobDescription: z.string().describe('The job description for the role.').optional(),
  history: z.array(ConversationHistorySchema).describe('The history of questions and answers in the interview so far.').optional(),
});
export type GenerateInterviewQuestionInput = z.infer<typeof GenerateInterviewQuestionInputSchema>;

const GenerateInterviewQuestionOutputSchema = z.object({
  question: z.string().describe('The next interview question to ask the candidate.'),
  isFinalQuestion: z.boolean().describe('Whether this is the last question of the interview round.').optional()
});
export type GenerateInterviewQuestionOutput = z.infer<typeof GenerateInterviewQuestionOutputSchema>;

export async function generateInterviewQuestion(input: GenerateInterviewQuestionInput): Promise<GenerateInterviewQuestionOutput> {
  return generateInterviewQuestionFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateInterviewQuestionPrompt',
  input: {schema: GenerateInterviewQuestionInputSchema},
  output: {schema: GenerateInterviewQuestionOutputSchema},
  prompt: `You are an expert interviewer for "{{company}}" conducting a "{{role}}" interview.

Your task is to act as the interviewer and generate the next question.

**Current Interview Round:** "{{round}}"
{{#if (eq round "Coding")}}
---
**CODING ROUND INSTRUCTIONS**
- **You must generate a LeetCode-style coding problem.**
- The function signature you provide MUST be in this programming language: **{{language}}**. Do NOT use any other language.
- Do NOT ask a behavioral or theoretical question. This is a coding round.
- If this is the first question (no history), generate a medium-difficulty problem.
- If there is a history, analyze the candidate's last performance.
  - If the last evaluation was 'Beginner', ask an easier follow-up problem on a similar topic.
  - If the last evaluation was 'Intermediate', ask a problem of similar difficulty.
  - If the last evaluation was 'Advanced', ask a more challenging problem on a related or new topic.
---
{{else}}
---
**THEORETICAL/BEHAVIORAL ROUND INSTRUCTIONS**
- You must ask an insightful behavioral or theoretical question relevant to the role and job description.
- Do NOT ask a coding problem.
- If this is the first question, ask a standard opening question based on the job description.
- If there is a history, analyze the candidate's last performance to ask a relevant follow-up.
  - If the last evaluation was 'Beginner', ask a more foundational follow-up question.
  - If the last evaluation was 'Intermediate', ask a follow-up of similar difficulty or a new topic.
  - If the last evaluation was 'Advanced', ask a more challenging or in-depth follow-up question.
- After 4 questions, you may set isFinalQuestion to true.
---
{{/if}}

{{#if jobDescription}}
**Job Description (for context):**
---
{{jobDescription}}
---
{{/if}}

{{#if history}}
**Interview History (most recent at the bottom):**
---
{{#each history}}
Question: {{this.question}}
Answer: {{this.answer}}
{{#if this.evaluation}}
(Evaluation: Score {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
---
{{/each}}
{{/if}}

Based on all the instructions and context above, generate the next single interview question now.`,
});


const generateInterviewQuestionFlow = ai.defineFlow(
  {
    name: 'generateInterviewQuestionFlow',
    inputSchema: GenerateInterviewQuestionInputSchema,
    outputSchema: GenerateInterviewQuestionOutputSchema,
  },
  async input => {    
    // A fallback in case of a catastrophic failure in the model itself.
    const fallbackQuestion = {
        question: "Apologies, I seem to have hit a technical snag. Let's try a different question: Can you describe a project you're particularly proud of and your role in it?",
        isFinalQuestion: false,
    };

    try {
      const {output} = await prompt(input);
      
      // If the model returns an empty or invalid response, use the fallback.
      if (!output?.question) {
        console.error("LLM returned empty output. Using fallback.", {input});
        return fallbackQuestion;
      }
      
      // Ensure the output always conforms to the schema to prevent downstream crashes.
      return {
        question: output.question,
        isFinalQuestion: output.isFinalQuestion ?? false,
      };
    } catch (error) {
      console.error("Critical error in generateInterviewQuestionFlow:", error, {input});
       return fallbackQuestion;
    }
  }
);
