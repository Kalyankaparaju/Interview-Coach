
'use server';

/**
 * @fileOverview Generates interview questions in a conversational manner.
 *
 * - generateInterviewQuestion - A function that generates the next interview question.
 * - GenerateInterviewQuestionInput - The input type for the generateInterviewQuestion function.
 * - GenerateInterviewQuestionOutput - The return type for the generateInterviewGistQuestion function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ConversationHistorySchema = z.object({
  question: z.string(),
  answer: z.string(),
  evaluation: z
    .object({
      score: z.number(),
      feedback: z.string(),
      competencyLevel: z.enum(['Beginner', 'Intermediate', 'Advanced']),
    })
    .optional(),
});

const GenerateInterviewQuestionInputSchema = z.object({
  company: z.string().describe('The name of the company.'),
  role: z.string().describe('The role being interviewed for.'),
  round: z.string().describe('The current interview round type (e.g., "Technical", "Behavioral").'),
  language: z.string().describe('The programming language for a coding round.').optional(),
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
  prompt: `You are an expert interviewer for "{{company}}" conducting a "{{role}}" interview. Your task is to generate the next single question.

**Interview Context**
- **Round Type:** {{round}}
- **Job Description:** {{#if jobDescription}}{{jobDescription}}{{else}}Not provided.{{/if}}

{{#if (eq round "Coding")}}
---
**CODING ROUND INSTRUCTIONS**
1.  **You MUST generate a LeetCode-style coding problem.** The function signature MUST be in this programming language: **{{language}}**.
2.  Do NOT ask a behavioral or theoretical question. This is a CODING round.
3.  Analyze the candidate's last performance if history is available.
    - If the last evaluation was 'Beginner', ask an easier follow-up problem.
    - If the last evaluation was 'Intermediate' or not present, ask a problem of medium difficulty.
    - If the last evaluation was 'Advanced', ask a more challenging problem.
---
{{else}}
---
**THEORETICAL/BEHAVIORAL ROUND INSTRUCTIONS**
1.  You must ask an insightful behavioral or theoretical question relevant to the role.
2.  Do NOT ask a coding problem.
3.  Analyze the candidate's last performance if history is available to ask a relevant follow-up question.
4.  After 4 questions, you may set isFinalQuestion to true.
---
{{/if}}

{{#if history}}
**Interview History (most recent at the bottom):**
---
{{#each history}}
Question: {{this.question}}
Answer: {{this.answer}}
{{#if this.evaluation}}
(Evaluation: Score {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
---
{{/each}}
{{/if}}

Based on all the instructions and the context provided, generate the next single interview question now.`,
});


const generateInterviewQuestionFlow = ai.defineFlow(
  {
    name: 'generateInterviewQuestionFlow',
    inputSchema: GenerateInterviewQuestionInputSchema,
    outputSchema: GenerateInterviewQuestionOutputSchema,
  },
  async input => {
    const isCoding = input.round?.toLowerCase().includes('coding');

    const fallbackQuestion = isCoding ? {
        question: `Apologies, I seem to have hit a technical snag. Let's try this instead:\n\nWrite a function in ${input.language || 'the language of your choice'} that takes a string as input and returns true if the string is a palindrome, and false otherwise. A palindrome is a word that reads the same forwards and backwards.`,
        isFinalQuestion: false,
    } : {
        question: "Apologies, I seem to have hit a technical snag. Let's try a different question: Can you describe a project you're particularly proud of and your role in it?",
        isFinalQuestion: false,
    };

    try {
      // The (eq round "Coding") helper wasn't working. We will select the prompt manually.
      const isCodingRound = input.round.toLowerCase().includes('coding');
      const promptTemplate = `You are an expert interviewer for "{{company}}" conducting a "{{role}}" interview. Your task is to generate the next single interview question.

**Interview Context**
- **Round Type:** {{round}}
- **Job Description:** {{#if jobDescription}}{{jobDescription}}{{else}}Not provided.{{/if}}

${
  isCodingRound
    ? `
---
**CODING ROUND INSTRUCTIONS**
1.  **You MUST generate a Le-et-Code-style coding problem.** The function signature MUST be in this programming language: **{{language}}**.
2.  Do NOT ask a behavioral or theoretical question. This is a CODING round.
3.  Analyze the candidate's last performance if history is available.
    - If the last evaluation was 'Beginner', ask an easier follow-up problem.
    - If the last evaluation was 'Intermediate' or not present, ask a problem of medium difficulty.
    - If the last evaluation was 'Advanced', ask a more challenging problem.
---
`
    : `
---
**THEORETICAL/BEHAVIORAL ROUND INSTRUCTIONS**
1.  You must ask an insightful behavioral or theoretical question relevant to the role.
2.  Do NOT ask a coding problem.
3.  Analyze the candidate's last performance if history is available to ask a relevant follow-up question.
4.  After 4 questions, you may set isFinalQuestion to true.
---
`
}

{{#if history}}
**Interview History (most recent at the bottom):**
---
{{#each history}}
Question: {{this.question}}
Answer: {{this.answer}}
{{#if this.evaluation}}
(Evaluation: Score {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
---
{{/each}}
{{/if}}

Based on all the instructions and the context provided, generate the next single interview question now.`

      const customPrompt = ai.definePrompt(
        {
          name: 'generateInterviewQuestionDynamicPrompt',
          input: {schema: GenerateInterviewQuestionInputSchema},
          output: {schema: GenerateInterviewQuestionOutputSchema},
          prompt: promptTemplate,
        }
      );

      const {output} = await customPrompt(input);
      
      if (!output?.question) {
        console.error("LLM returned empty output. Using fallback.", {input});
        return fallbackQuestion;
      }
      
      return {
        question: output.question,
        isFinalQuestion: output.isFinalQuestion ?? false,
      };
    } catch (error) {
      console.error("Critical error in generateInterviewQuestionFlow, using fallback:", error, {input});
       return fallbackQuestion;
    }
  }
);
