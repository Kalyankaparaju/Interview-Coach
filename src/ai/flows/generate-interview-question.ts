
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

{{#if history}}
This is the conversation history so far:
{{#each history}}
Interviewer: {{this.question}}
Candidate: {{this.answer}}
{{/each}}

Based on the candidate's last answer, ask a relevant follow-up question. The question should be appropriate for the role and interview round.

{{#if (eq round "Coding")}}
If the history has fewer than 4 items, ask a follow-up question about the previous coding problem. Otherwise, ask a brand new coding question and do not set isFinalQuestion to true.
{{else}}
Keep the interview going for a few questions. After 3-4 questions, you can ask a final question and set isFinalQuestion to true.
{{/if}}

{{else}}
Ask your first question to the candidate for this interview round.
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
    if (!output?.question) {
      throw new Error("The AI failed to generate a question.");
    }
    // Ensure the output conforms to the schema, especially the optional boolean.
    // This prevents crashes if the model returns a slightly malformed response.
    return {
      question: output.question,
      isFinalQuestion: output.isFinalQuestion ?? false,
    };
  }
);
