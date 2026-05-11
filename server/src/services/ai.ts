import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export interface ReviewComment {
  file_path: string;
  line_number: number;
  comment: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  suggested_fix?: string;
}

export interface ReviewResult {
  overall_score: number;
  ai_summary: string;
  comments: ReviewComment[];
}

export class AIService {
  static async generateReview(diff: string): Promise<ReviewResult> {
    const prompt = `
You are an expert AI Code Reviewer. Analyze the following Git diff and provide a comprehensive code review.
Focus on:
1. Code quality and best practices
2. Potential bugs
3. Security vulnerabilities
4. Performance issues
5. Maintainability

Respond ONLY with a valid JSON object matching the following structure:
{
  "overall_score": <number between 0 and 100>,
  "ai_summary": "<a paragraph summarizing the review>",
  "comments": [
    {
      "file_path": "<path to the file>",
      "line_number": <the approximate line number of the issue in the new file>,
      "comment": "<the review comment>",
      "severity": "<critical | high | medium | low | info>",
      "suggested_fix": "<optional: a code snippet showing how to fix it>"
    }
  ]
}

Here is the Git Diff:
\`\`\`diff
${diff}
\`\`\`
    `;

    try {
      const model = genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        }
      });

      const result = await model.generateContent(prompt);
      const response = result.response;
      const content = response.text();

      if (!content) throw new Error('No content from Gemini');

      const parsedResult = JSON.parse(content) as ReviewResult;
      return parsedResult;
    } catch (error: any) {
      console.error('Error generating AI review:', error);
      
      // Fallback for demo purposes if API key has no quota (429 error)
      if (error?.status === 429 || error?.message?.includes('quota') || error?.message?.toLowerCase().includes('exhausted')) {
        console.log("⚠️ Gemini Quota Exceeded. Returning mocked review data so development can continue.");
        return {
          overall_score: 85,
          ai_summary: "This is a **MOCKED** review because your Gemini API key exceeded its quota. The code generally looks okay, but there are a few minor issues to address. Please check your billing settings in the Google AI Studio dashboard to use the real AI pipeline.",
          comments: [
            {
              file_path: "README.md",
              line_number: 1,
              comment: "Consider adding more robust error handling here.",
              severity: "medium",
              suggested_fix: "try { \n  // code \n} catch(e) { \n  console.error(e); \n}"
            },
            {
              file_path: "README.md",
              line_number: 5,
              comment: "Variable could be typed more strictly instead of using 'any'.",
              severity: "low"
            }
          ]
        };
      }
      
      throw new Error('Failed to generate AI review');
    }
  }
}
