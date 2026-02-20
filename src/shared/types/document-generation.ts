import { z } from 'zod'

export const DocumentTypeSchema = z.enum(['word', 'ppt', 'excel'])
export type DocumentType = z.infer<typeof DocumentTypeSchema>

export const DocumentJobStatusSchema = z.enum([
  'queued',
  'planning',
  'awaiting_confirmation',
  'generating',
  'ready',
  'failed',
  'canceled',
])
export type DocumentJobStatus = z.infer<typeof DocumentJobStatusSchema>

export const CitationConfidenceSchema = z.enum(['high', 'medium', 'low', 'unknown'])
export type CitationConfidence = z.infer<typeof CitationConfidenceSchema>

export const CitationItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string().optional(),
  timestamp: z.number(),
  confidence: CitationConfidenceSchema,
  note: z.string().optional(),
})
export type CitationItem = z.infer<typeof CitationItemSchema>

export const DocumentPlanSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  objective: z.string(),
  bullets: z.array(z.string()).default([]),
})
export type DocumentPlanSection = z.infer<typeof DocumentPlanSectionSchema>

export const DocumentPlanSchema = z.object({
  language: z.string().default('en'),
  includeImages: z.boolean().default(true),
  requireCitations: z.boolean().default(true),
  requestImageGenerationConfirmation: z.boolean().default(false),
  summary: z.string(),
  sections: z.array(DocumentPlanSectionSchema).default([]),
  citations: z.array(CitationItemSchema).default([]),
})
export type DocumentPlan = z.infer<typeof DocumentPlanSchema>

export const DocumentOutputSchema = z.object({
  fileName: z.string(),
  mimeType: z.string(),
  storageKey: z.string().optional(),
  localPath: z.string().optional(),
  createdAt: z.number(),
})
export type DocumentOutput = z.infer<typeof DocumentOutputSchema>

export const DocumentJobErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
})
export type DocumentJobError = z.infer<typeof DocumentJobErrorSchema>

export const DocumentJobSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  type: DocumentTypeSchema,
  status: DocumentJobStatusSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
  latestUserPrompt: z.string().default(''),
  plan: DocumentPlanSchema.optional(),
  output: DocumentOutputSchema.optional(),
  error: DocumentJobErrorSchema.optional(),
})
export type DocumentJob = z.infer<typeof DocumentJobSchema>
