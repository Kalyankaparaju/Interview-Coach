'use server';

/**
 * @fileOverview Predicts interview rounds based on company and role.
 *
 * - predictInterviewRounds - Predicts the likely interview rounds for a given company and role.
 * - PredictInterviewRoundsInput - The input type for the predictInterviewRounds function.
 * - PredictInterviewRoundsOutput - The return type for the predictInterviewRounds function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const PredictInterviewRoundsInputSchema = z.object({
  company: z.string().describe('The name of the company.'),
  role: z.string().describe('The role being interviewed for.'),
});
export type PredictInterviewRoundsInput = z.infer<
  typeof PredictInterviewRoundsInputSchema
>;

const PredictInterviewRoundsOutputSchema = z.object({
  rounds: z
    .array(z.string())
    .describe(
      'A list of predicted interview rounds (e.g., Coding, Technical, HR, Behavioral, Leadership Principles).'
    ),
});
export type PredictInterviewRoundsOutput = z.infer<
  typeof PredictInterviewRoundsOutputSchema
>;

export async function predictInterviewRounds(
  input: PredictInterviewRoundsInput
): Promise<PredictInterviewRoundsOutput> {
  return predictInterviewRoundsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'predictInterviewRoundsPrompt',
  input: {schema: PredictInterviewRoundsInputSchema},
  output: {schema: PredictInterviewRoundsOutputSchema},
  prompt: `You are an expert career coach specializing in interview preparation.

  Based on the company "{{company}}" and the role "{{role}}", predict the likely interview rounds.

  Research common interview rounds from open source data. If unavailable, provide a standard set of rounds (Coding, Technical, HR, Behavioral, Leadership Principles).
  The output should be a JSON array of strings representing the predicted interview rounds.
  `,
});

const predictInterviewRoundsFlow = ai.defineFlow(
  {
    name: 'predictInterviewRoundsFlow',
    inputSchema: PredictInterviewRoundsInputSchema,
    outputSchema: PredictInterviewRoundsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
