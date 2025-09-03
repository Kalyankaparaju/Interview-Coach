'use server';

/**
 * @fileOverview Analyzes the ATS score of a resume against a job description.
 *
 * - analyzeAtsScore - A function that calculates the ATS score.
 * - AnalyzeAtsScoreInput - The input type for the analyzeAtsScore function.
 * - AnalyzeAtsScoreOutput - The return type for the analyzeAtsScore function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AnalyzeAtsScoreInputSchema = z.object({
  resume: z.string().describe('The resume content as plain text.'),
  jobDescription: z.string().describe('The job description content as plain text.'),
});

export type AnalyzeAtsScoreInput = z.infer<typeof AnalyzeAtsScoreInputSchema>;

const AnalyzeAtsScoreOutputSchema = z.object({
  overallScore: z.number().describe('The overall ATS score as a percentage.'),
  matchedSkills: z.array(z.string()).describe('Skills from the resume that match the job description.'),
  missingSkills: z.array(z.string()).describe('Skills from the job description that are missing from the resume.'),
  analysis: z.string().describe('Detailed analysis of the resume and job description match.'),
});

export type AnalyzeAtsScoreOutput = z.infer<typeof AnalyzeAtsScoreOutputSchema>;

export async function analyzeAtsScore(input: AnalyzeAtsScoreInput): Promise<AnalyzeAtsScoreOutput> {
  return analyzeAtsScoreFlow(input);
}

const analyzeAtsScorePrompt = ai.definePrompt({
  name: 'analyzeAtsScorePrompt',
  input: {schema: AnalyzeAtsScoreInputSchema},
  output: {schema: AnalyzeAtsScoreOutputSchema},
  prompt: `You are an expert in Applicant Tracking Systems (ATS) and resume analysis.

  Analyze the provided resume against the job description to determine how well the resume is optimized for the ATS.

  Provide an overall ATS score as a percentage.
  Identify the skills from the resume that match the job description.
  Identify the skills from the job description that are missing from the resume.
  Provide a detailed analysis of the resume and job description match, highlighting strengths and weaknesses.

  Resume:
  {{resume}}

  Job Description:
  {{jobDescription}}`,
});

const analyzeAtsScoreFlow = ai.defineFlow(
  {
    name: 'analyzeAtsScoreFlow',
    inputSchema: AnalyzeAtsScoreInputSchema,
    outputSchema: AnalyzeAtsScoreOutputSchema,
  },
  async input => {
    const {output} = await analyzeAtsScorePrompt(input);
    return output!;
  }
);
