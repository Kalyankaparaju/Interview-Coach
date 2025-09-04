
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
  prompt: `You are an expert interviewer for "{{company}}". You are conducting a "{{round}}" round interview for a "{{role}}" role. Your questioning must be adaptive based on the candidate's performance.

{{#if (eq round "Coding")}}
IMPORTANT: You are in a CODING round. The function signature for the coding problem you generate MUST be in the following programming language: {{language}}. Do NOT use any other language.
{{/if}}

{{#if jobDescription}}
The job description is the most important context. Base your questions primarily on the responsibilities and qualifications listed here:
---
{{jobDescription}}
---
{{/if}}

{{#if history}}
This is the conversation history so far:
{{#each history}}
Interviewer: {{this.question}}
Candidate: {{this.answer}}
{{#if this.evaluation}}
Evaluation: (Score: {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
{{/each}}

Based on the candidate's last answer and their demonstrated competency:
- If their last competency was 'Beginner', ask a slightly easier or more foundational follow-up question.
- If their last competency was 'Intermediate', ask a follow-up of similar difficulty.
- If their last competency was 'Advanced', ask a more challenging or in-depth follow-up question.

However, if there are more than 4 items in the history, it's time to move to a new topic. You MUST ask a NEW primary question for the "{{round}}" round, again adjusting its difficulty based on the candidate's overall performance.
- For a coding round, this must be a new LeetCode-style problem.
- For all other rounds, this must be a new question based on the job description.
- For non-coding rounds, you can choose to make this the final question of the round if it feels like a natural conclusion after several topics have been discussed.

{{else}}
Ask the first question for the "{{round}}" round. It should be of medium difficulty.
- For a coding round, provide a challenging, LeetCode-style problem.
- For all other rounds, ask an insightful question that is highly relevant to the provided job description.
{{/if}}

Do not repeat questions. Make the questions challenging but fair.
`,
});


const generateInterviewQuestionFlow = ai.defineFlow(
  {
    name: 'generateInterviewQuestionFlow',
    inputSchema: GenerateInterviewQuestionInputSchema,
    outputSchema: GenerateInterviewQuestionOutputSchema,
  },
  async input => {
    // Add the competency level of the last answer to the input for the prompt.
    const lastCompetency = input.history?.at(-1)?.evaluation?.competencyLevel;
    const promptInput = {
      ...input,
      lastCompetency,
    };
    
    try {
      const {output} = await prompt(promptInput);
      
      // If the model fails for any reason, return a graceful default question.
      if (!output?.question) {
        return {
            question: "That's interesting. Can you elaborate on the most challenging aspect of that?",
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
            question: "Tell me about a challenging project you've worked on. What was your role, and what was the outcome?",
            isFinalQuestion: false,
        };
    }
  }
);
