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
  score: z.number().describe('A score for the answer, from 1 (poor) to 10 (excellent).'),
  feedback: z.string().describe('Detailed feedback on the answer, explaining the score.'),
  competencyLevel: z
    .enum(['Beginner', 'Intermediate', 'Advanced'])
    .describe('The demonstrated competency level of the candidate based on their answer.'),
  transcript: z.string().describe("Transcript of the user's voice-based answer."),
});
export type EvaluateVoiceAnswerOutput = z.infer<typeof EvaluateVoiceAnswerOutputSchema>;

export async function evaluateVoiceAnswer(input: EvaluateVoiceAnswerInput): Promise<EvaluateVoiceAnswerOutput> {
  return evaluateVoiceAnswerFlow(input);
}

const prompt = ai.definePrompt({
  name: 'evaluateVoiceAnswerPrompt',
  input: {schema: EvaluateVoiceAnswerInputSchema},
  output: {schema: EvaluateVoiceAnswerOutputSchema},
  prompt: `You are an expert interview coach evaluating a candidate's answer to a question.

Question: {{{question}}}
Answer: {{{answer}}}

1.  Provide a score for the answer on a scale of 1 (poor) to 10 (excellent).
2.  Write detailed, constructive feedback explaining the reasoning for the score.
3.  Assess the candidate's demonstrated competency level as "Beginner", "Intermediate", or "Advanced" based on the quality and depth of their answer.
4.  Provide a clean transcript of the answer.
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
