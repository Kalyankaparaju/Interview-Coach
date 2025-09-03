
/**
 * @fileOverview Zod schemas for the coding challenge evaluation flow.
 */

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
