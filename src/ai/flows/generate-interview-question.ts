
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
  history: z
    .array(ConversationHistorySchema)
    .describe('The history of questions and answers in the interview so far.')
    .optional(),
  // === New fields for Coding Round state management ===
  mainQuestion: z.string().describe('The current main coding problem being discussed.').nullable().optional(),
  followUpsAsked: z.number().describe('How many follow-up questions have been asked for the current main question.').optional(),
  mainQuestionsAsked: z.number().describe('How many main questions have been asked in this round.').optional(),
});
export type GenerateInterviewQuestionInput = z.infer<typeof GenerateInterviewQuestionInputSchema>;

const GenerateInterviewQuestionOutputSchema = z.object({
  question: z.string().describe('The next interview question to ask the candidate.'),
  isFinalQuestion: z.boolean().describe('Whether this is the last question of the interview round.').optional(),
  isFollowUp: z.boolean().describe('Whether this question is a follow-up to the main question.').optional(),
  mainQuestion: z.string().describe('The main question being tracked. This is passed back to the client.').optional(),
});
export type GenerateInterviewQuestionOutput = z.infer<typeof GenerateInterviewQuestionOutputSchema>;

export async function generateInterviewQuestion(input: GenerateInterviewQuestionInput): Promise<GenerateInterviewQuestionOutput> {
  return generateInterviewQuestionFlow(input);
}

const generateInterviewQuestionFlow = ai.defineFlow(
  {
    name: 'generateInterviewQuestionFlow',
    inputSchema: GenerateInterviewQuestionInputSchema,
    outputSchema: GenerateInterviewQuestionOutputSchema,
  },
  async (input) => {
    const isCodingRound = input.round.toLowerCase().includes('coding');

    const fallbackQuestion = isCodingRound
      ? {
          question: `Apologies, I seem to have hit a technical snag. Let's try this instead:\n\nWrite a function in ${
            input.language || 'the language of your choice'
          } that takes a string as input and returns true if the string is a palindrome, and false otherwise. A palindrome is a word that reads the same forwards and backwards.`,
          isFinalQuestion: false,
          isFollowUp: false,
          mainQuestion: 'Palindrome Check',
        }
      : {
          question:
            "Apologies, I seem to have hit a technical snag. Let's try a different question: Can you describe a project you're particularly proud of and your role in it?",
          isFinalQuestion: false,
          isFollowUp: false,
        };
    
    let promptTemplate: string;

    if (isCodingRound) {
      promptTemplate = `You are an expert interviewer for "{{company}}" conducting a "{{role}}" coding interview.

**CODING ROUND INSTRUCTIONS**
- **Language:** {{language}}
- **Total Main Problems Asked So Far:** {{mainQuestionsAsked}} (Aim for 2-3 total in 30 mins)
- **Job Description:** {{#if jobDescription}}{{jobDescription}}{{else}}Not provided.{{/if}}

{{#if mainQuestion}}
---
**Current Main Problem:**
"{{mainQuestion}}"

**Candidate's Last Answer (to the main problem or a follow-up):**
"{{{history.[-1].answer}}}"
(Evaluation: Score {{history.[-1].evaluation.score}}/10, Competency: {{history.[-1].evaluation.competencyLevel}})

**Follow-up Questions Asked for this Problem:** {{followUpsAsked}} / 4
---

**YOUR TASK:**
Based on the candidate's last answer, you have two choices:

1.  **GENERATE A FOLLOW-UP:** If 'followUpsAsked' is less than 4, generate ONE relevant follow-up question related to their code. Examples: "Can you explain the time complexity?", "What if the input contained duplicates?", "How could you solve this without extra space?".
    - Your output MUST set "isFollowUp" to true.
    - Your output MUST set "isFinalQuestion" to false.

2.  **GENERATE A NEW MAIN PROBLEM:** If 'followUpsAsked' is 4, you MUST generate a NEW, main LeetCode-style problem.
    - If you have already asked 2 main problems (i.e., 'mainQuestionsAsked' is 2), this new problem is the FINAL one. Set "isFinalQuestion" to true.
    - Otherwise, set "isFinalQuestion" to false.
    - Your output MUST set "isFollowUp" to false.

{{else}}
---
**YOUR TASK:**
- **Generate the FIRST main LeetCode-style coding problem** for this interview.
- The problem should be relevant to the "{{role}}" role and the provided job description.
- Ensure the function signature is in **{{language}}**.
- Your output must set "isFollowUp" to false.
- Your output must set "isFinalQuestion" to false.
---
{{/if}}

Generate the next question now.
`;
    } else {
      // Non-coding round prompt
      promptTemplate = `You are an expert interviewer for "{{company}}" conducting a "{{role}}" interview. Your task is to generate the next single interview question.

**Interview Context**
- **Round Type:** {{round}}
- **Job Description:** {{#if jobDescription}}{{jobDescription}}{{else}}Not provided.{{/if}}

---
**THEORETICAL/BEHAVIORAL ROUND INSTRUCTIONS**
1.  You must ask an insightful behavioral or theoretical question relevant to the role. Do NOT ask a coding problem.
2.  Analyze the candidate's last performance if history is available to ask a relevant follow-up question.
3.  The interview consists of exactly 4 questions.
4.  If the candidate has answered 3 questions so far (i.e., the history contains 3 evaluated answers), the next question you generate is the last one. You MUST set "isFinalQuestion" to true. Otherwise, set it to false.
---

{{#if history}}
**Interview History (most recent at the bottom):**
---
{{#each history}}
Question: {{this.question}}
Answer: {{{this.answer}}}
{{#if this.evaluation}}
(Evaluation: Score {{this.evaluation.score}}/10, Competency: {{this.evaluation.competencyLevel}})
{{/if}}
---
{{/each}}
{{else}}
No history yet. This is the first question.
{{/if}}

Based on all the instructions and the context provided, generate the next single interview question now.`;
    }

    try {
      const customPrompt = ai.definePrompt({
        name: 'generateInterviewQuestionDynamicPrompt',
        input: {schema: GenerateInterviewQuestionInputSchema},
        output: {schema: GenerateInterviewQuestionOutputSchema},
        prompt: promptTemplate,
      });

      const {output} = await customPrompt(input);

      if (!output?.question) {
        console.error('LLM returned empty output. Using fallback.', {input});
        return fallbackQuestion;
      }
      
      let trackedMainQuestion = input.mainQuestion;
      if (isCodingRound) {
        if (output.isFollowUp) {
          // If it's a follow-up, the main question stays the same.
          trackedMainQuestion = input.mainQuestion;
        } else {
          // If it's a new main question, the new question text becomes the main question.
          trackedMainQuestion = output.question;
        }
      }

      return {
        ...output,
        isFinalQuestion: output.isFinalQuestion ?? false,
        isFollowUp: output.isFollowUp ?? false,
        mainQuestion: trackedMainQuestion ?? undefined,
      };

    } catch (error) {
      console.error('Critical error in generateInterviewQuestionFlow, using fallback:', error, {input});
      return fallbackQuestion;
    }
  }
);

    