
'use server';

/**
 * @fileOverview Evaluates a user's solution to a coding challenge.
 *
 * - evaluateCodeChallenge - A function that evaluates the code.
 */

import { ai } from '@/ai/genkit';
import {
  EvaluateCodeChallengeInputSchema,
  type EvaluateCodeChallengeInput,
  EvaluateCodeChallengeOutputSchema,
  type EvaluateCodeChallengeOutput,
} from '@/ai/schemas/coding-challenge';

export async function evaluateCodeChallenge(
  input: EvaluateCodeChallengeInput
): Promise<EvaluateCodeChallengeOutput> {
  return evaluateCodeChallengeFlow(input);
}

const prompt = ai.definePrompt({
  name: 'evaluateCodeChallengePrompt',
  input: { schema: EvaluateCodeChallengeInputSchema },
  output: { schema: EvaluateCodeChallengeOutputSchema },
  prompt: `You are an expert software engineer acting as a coding interviewer. Evaluate the user's solution for the given problem statement.

Your evaluation must prioritize the following metrics in order:
1.  **Logic Correctness**: Is the solution correct? Does it handle edge cases?
2.  **Time Complexity**: What is the Big O time complexity? Is it optimal?
3.  **Space Complexity**: What is the Big O space complexity? Is it optimal?

Problem Statement:
{{{problemStatement}}}

Role context (if provided): {{{role}}}

Language: {{{language}}}

User's Solution:
'''
{{{solution}}}
'''

Provide a detailed evaluation based on the metrics above. Give constructive feedback and suggest improvements if the solution is not optimal. Determine if the provided solution is optimal.`,
});

const evaluateCodeChallengeFlow = ai.defineFlow(
  {
    name: 'evaluateCodeChallengeFlow',
    inputSchema: EvaluateCodeChallengeInputSchema,
    outputSchema: EvaluateCodeChallengeOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
