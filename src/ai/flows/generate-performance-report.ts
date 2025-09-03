'use server';

/**
 * @fileOverview Generates a comprehensive performance report after a simulated interview.
 *
 * - generatePerformanceReport - A function that generates the performance report.
 * - GeneratePerformanceReportInput - The input type for the generatePerformanceReport function.
 * - GeneratePerformanceReportOutput - The return type for the generatePerformanceReport function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GeneratePerformanceReportInputSchema = z.object({
  overallScore: z.number().describe('The overall score of the interview performance.'),
  feedback: z.string().describe('Detailed feedback on the interview.'),
  areasForImprovement: z.string().describe('Areas for improvement identified during the interview.'),
  matchedSkills: z.string().describe('Skills matched during the interview'),
  missingSkills: z.string().describe('Skills missing during the interview'),
});
export type GeneratePerformanceReportInput = z.infer<typeof GeneratePerformanceReportInputSchema>;

const GeneratePerformanceReportOutputSchema = z.object({
  report: z.string().describe('The generated performance report.'),
});
export type GeneratePerformanceReportOutput = z.infer<typeof GeneratePerformanceReportOutputSchema>;

export async function generatePerformanceReport(input: GeneratePerformanceReportInput): Promise<GeneratePerformanceReportOutput> {
  return generatePerformanceReportFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generatePerformanceReportPrompt',
  input: {schema: GeneratePerformanceReportInputSchema},
  output: {schema: GeneratePerformanceReportOutputSchema},
  prompt: `You are an AI-powered performance report generator. Based on the interview performance data provided, you will generate a comprehensive report highlighting the candidate's strengths, weaknesses, and areas for improvement.

Overall Score: {{{overallScore}}}
Feedback: {{{feedback}}}
Areas for Improvement: {{{areasForImprovement}}}
Matched Skills: {{{matchedSkills}}}
Missing Skills: {{{missingSkills}}}

Generate a detailed performance report:`,
});

const generatePerformanceReportFlow = ai.defineFlow(
  {
    name: 'generatePerformanceReportFlow',
    inputSchema: GeneratePerformanceReportInputSchema,
    outputSchema: GeneratePerformanceReportOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
