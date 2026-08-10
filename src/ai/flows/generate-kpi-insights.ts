'use server';
/**
 * @fileOverview An AI agent that generates insights based on KPI data from ERPNext instances.
 *
 * - generateKPIInsights - A function that generates KPI insights.
 * - GenerateKPIInsightsInput - The input type for the generateKPIInsights function.
 * - GenerateKPIInsightsOutput - The return type for the generateKPIInsights function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateKPIInsightsInputSchema = z.object({
  dhkKPIs: z.record(z.any()).describe('KPI data from the DHK ERPNext instance.'),
  toko88KPIs: z.record(z.any()).describe('KPI data from the TOKO88 ERPNext instance.'),
  dateRange: z.string().describe('The date range for the KPI data.'),
});
export type GenerateKPIInsightsInput = z.infer<typeof GenerateKPIInsightsInputSchema>;

const GenerateKPIInsightsOutputSchema = z.object({
  insights: z.string().describe('AI-driven insights based on the KPI data.'),
});
export type GenerateKPIInsightsOutput = z.infer<typeof GenerateKPIInsightsOutputSchema>;

export async function generateKPIInsights(input: GenerateKPIInsightsInput): Promise<GenerateKPIInsightsOutput> {
  return generateKPIInsightsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'generateKPIInsightsPrompt',
  input: {schema: GenerateKPIInsightsInputSchema},
  output: {schema: GenerateKPIInsightsOutputSchema},
  prompt: `You are an AI assistant that analyzes KPI data from two ERPNext instances (DHK and TOKO88) and provides insights to the user.

  Analyze the KPI data for the date range: {{{dateRange}}}.

  DHK KPIs: {{{dhkKPIs}}}
  TOKO88 KPIs: {{{toko88KPIs}}}

  Provide actionable insights and recommendations based on the data. Highlight areas needing attention and suggest potential improvements.
  Format the output in a concise and easy-to-understand manner.
  Focus on identifying trends, anomalies, and significant differences between the two instances.
  What action plans can be recommended based on the data?
  What areas of the business may require additional attention or resources?
  What are the key drivers of success and how can they be replicated?
  Include a summary of the KPIs for each instance.
`,
});

const generateKPIInsightsFlow = ai.defineFlow(
  {
    name: 'generateKPIInsightsFlow',
    inputSchema: GenerateKPIInsightsInputSchema,
    outputSchema: GenerateKPIInsightsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
