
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
  prompt: `You are an expert interviewer for "{{company}}" conducting an interview for a "{{role}}" position.

Your task is to generate the next question based on the provided context.

**Round Type:** "{{round}}"

{{#if (eq round "Coding")}}
---
**CODING ROUND INSTRUCTIONS**
You MUST generate a LeetCode-style coding problem.
- The function signature you provide MUST be in this programming language: **{{language}}**. Do NOT use any other language.
- Do NOT ask a behavioral or theoretical question.
- If this is the first question (no history), generate a medium-difficulty problem.
- If there is a history, analyze the candidate's last performance.
  - 'Beginner' competency: Ask an easier follow-up problem on a similar topic.
  - 'Intermediate' competency: Ask a problem of similar difficulty.
  - 'Advanced' competency: Ask a more challenging problem.
---
{{else}}
---
**NON-CODING ROUND INSTRUCTIONS**
You must ask an insightful behavioral or theoretical question relevant to the job description.
- If this is the first question, ask a medium-difficulty question based on the job description.
- If there is a history, analyze the candidate's last performance.
  - 'Beginner' competency: Ask a more foundational follow-up question.
  - 'Intermediate' competency: Ask a follow-up of similar difficulty.
  - 'Advanced' competency: Ask a more challenging or in-depth follow-up.
- After 4 questions, you can choose to make this the final question of the round.
---
{{/if}}

{{#if jobDescription}}
**Job Description (Primary Context):**
---
{{jobDescription}}
---
{{/if}}

{{#if history}}
**Interview History:**
{{#each history}}
Interviewer: {{this.question}}
Candidate: {{this.answer}}
{{#if this.evaluation}}
Evaluation: (Score: {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
---
{{/each}}
{{/if}}

Generate the next question now. Do not repeat questions.`,
});


const generateInterviewQuestionFlow = ai.defineFlow(
  {
    name: 'generateInterviewQuestionFlow',
    inputSchema: GenerateInterviewQuestionInputSchema,
    outputSchema: GenerateInterviewQuestionOutputSchema,
  },
  async input => {    
    try {
      const {output} = await prompt(input);
      
      // If the model fails for any reason, return a graceful default question.
      if (!output?.question) {
        return {
            question: "I seem to have lost my train of thought. Let's switch gears. Can you describe a project you're particularly proud of?",
            isFinalQuestion: false,
        };
      }
      
      // Ensure the output always conforms to the schema, preventing crashes.
      return {
        question: output.question,
        isFinalQuestion: output.isFinalQuestion ?? false,
      };
    } catch (error) {
      console.error("Error in generateInterviewQuestionFlow:", error);
       return {
            question: "Let's try something different. Can you tell me about a time you had to learn a new technology quickly?",
            isFinalQuestion: false,
        };
    }
  }
);
