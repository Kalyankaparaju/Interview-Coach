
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
});

const GenerateInterviewQuestionInputSchema = z.object({
  company: z.string().describe('The name of the company.'),
  role: z.string().describe('The role being interviewed for.'),
  round: z.string().describe('The current interview round type (e.g., "Technical", "Behavioral").'),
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
  prompt: `You are an expert interviewer for "{{company}}". You are conducting a "{{round}}" round interview for a "{{role}}" role.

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
{{/each}}

Based on the candidate's last answer, ask a relevant follow-up question.
However, if there are more than 4 items in the history, it's time to move to a new topic. You MUST ask a NEW primary question for the "{{round}}" round instead of a follow-up. 
- For a coding round, this must be a new LeetCode-style problem.
- For all other rounds, this must be a new question based on the job description.
- For non-coding rounds, you can choose to make this the final question of the round if it feels like a natural conclusion after several topics have been discussed.

{{else}}
Ask the first question for the "{{round}}" round. 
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
    const {output} = await prompt(input);
    
    // If the model fails for any reason, return a graceful default question.
    if (!output?.question) {
      return {
          question: "Tell me about a challenging project you've worked on. What was your role, and what was the outcome?",
          isFinalQuestion: false,
      };
    }
    
    // Ensure the output always conforms to the schema, preventing crashes.
    return {
      question: output.question,
      isFinalQuestion: output.isFinalQuestion ?? false,
    };
  }
);
