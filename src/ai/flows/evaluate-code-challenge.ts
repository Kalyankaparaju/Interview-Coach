'use server';

/**
 * @fileOverview Evaluates a user's solution to a coding challenge.
 *
 * - evaluateCodeChallenge - A function that evaluates the code.
 * - EvaluateCodeChallengeInput - The input type for the evaluateCodeChallenge function.
 * - EvaluateCodeChallengeOutput - The return type for the evaluateCodeChallenge function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

export const SupportedLanguagesSchema = z.enum([
  'javascript',
  'python',
  'java',
  'csharp',
  'cpp',
  'ruby',
  'golang',
]);
export type SupportedLanguages = z.infer<typeof SupportedLanguagesSchema>;

export const EvaluateCodeChallengeInputSchema = z.object({
  language: SupportedLanguagesSchema.describe('The programming language of the solution.'),
  problemStatement: z.string().describe('The problem statement for the coding challenge.'),
  solution: z.string().describe("The user's code solution."),
  role: z.string().optional().describe('The job role the user is practicing for.'),
});
export type EvaluateCodeChallengeInput = z.infer<typeof EvaluateCodeChallengeInputSchema>;

export const EvaluateCodeChallengeOutputSchema = z.object({
  logicCorrectness: z.string().describe('Feedback on the logical correctness of the solution.'),
  timeComplexity: z.string().describe('Analysis of the time complexity (Big O notation).'),
  spaceComplexity: z.string().describe('Analysis of the space complexity (Big O notation).'),
  feedback: z.string().describe('Overall feedback and suggestions for improvement.'),
  isOptimal: z.boolean().describe('Whether the solution is considered optimal.'),
});
export type EvaluateCodeChallengeOutput = z.infer<typeof EvaluateCodeChallengeOutputSchema>;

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
