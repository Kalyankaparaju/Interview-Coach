'use server';

/**
 * @fileOverview A flow to evaluate voice-based answers to theoretical questions.
 *
 * - evaluateVoiceAnswer - A function that handles the evaluation process.
 * - EvaluateVoiceAnswerInput - The input type for the evaluateVoiceAnswer function.
 * - EvaluateVoiceAnswerOutput - The return type for the evaluateVoiceAnswer function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const EvaluateVoiceAnswerInputSchema = z.object({
  question: z.string().describe('The theoretical question asked.'),
  answer: z.string().describe('The voice-based answer provided by the user.'),
});
export type EvaluateVoiceAnswerInput = z.infer<typeof EvaluateVoiceAnswerInputSchema>;

const EvaluateVoiceAnswerOutputSchema = z.object({
  score: z.number().describe('The overall score of the answer.'),
  feedback: z.string().describe('Detailed feedback on the answer.'),
  transcript: z.string().describe('Transcript of the user\'s voice-based answer.'),
});
export type EvaluateVoiceAnswerOutput = z.infer<typeof EvaluateVoiceAnswerOutputSchema>;

export async function evaluateVoiceAnswer(input: EvaluateVoiceAnswerInput): Promise<EvaluateVoiceAnswerOutput> {
  return evaluateVoiceAnswerFlow(input);
}

const prompt = ai.definePrompt({
  name: 'evaluateVoiceAnswerPrompt',
  input: {schema: EvaluateVoiceAnswerInputSchema},
  output: {schema: EvaluateVoiceAnswerOutputSchema},
  prompt: `You are an interview coach evaluating a candidate's answer to a theoretical question.

Question: {{{question}}}
Answer: {{{answer}}}

Provide a score (out of 10), detailed feedback, and a transcript of the answer.
`,
});

const evaluateVoiceAnswerFlow = ai.defineFlow(
  {
    name: 'evaluateVoiceAnswerFlow',
    inputSchema: EvaluateVoiceAnswerInputSchema,
    outputSchema: EvaluateVoiceAnswerOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
