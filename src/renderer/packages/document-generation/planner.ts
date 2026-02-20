import { v4 as uuidv4 } from 'uuid'
import type { CitationItem, DocumentPlan, DocumentType, Session } from 'src/shared/types'

export type PlanBuildOptions = {
  language?: string
  includeImages?: boolean
  requestImageGenerationConfirmation?: boolean
}

export function getLatestUserPrompt(session: Session): string {
  const latest = [...session.messages].reverse().find((m) => m.role === 'user')
  if (!latest) {
    return ''
  }
  return latest.contentParts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
    .trim()
}

function getDefaultSummary(type: DocumentType, latestPrompt: string) {
  const base = latestPrompt || 'Generate a high-quality office document from current session context.'
  switch (type) {
    case 'word':
      return `Word plan: ${base}`
    case 'ppt':
      return `PPT plan: ${base}`
    case 'excel':
      return `Excel plan: ${base}`
  }
}

function getDefaultSections(type: DocumentType) {
  if (type === 'word') {
    return [
      {
        id: uuidv4(),
        title: 'Title and Overview',
        objective: 'Build a clean, well-structured document introduction.',
        bullets: ['Title', 'Subtitle', 'Executive summary'],
      },
      {
        id: uuidv4(),
        title: 'Main Content',
        objective: 'Merge and rewrite core content into coherent sections.',
        bullets: ['Section headings', 'Paragraph hierarchy', 'Consistent style'],
      },
      {
        id: uuidv4(),
        title: 'References and Appendix',
        objective: 'Provide citations, timestamps, and confidence ranking.',
        bullets: ['Citation list', 'Source timestamp', 'Confidence level'],
      },
    ]
  }
  if (type === 'ppt') {
    return [
      {
        id: uuidv4(),
        title: 'Deck Outline',
        objective: 'Create a coherent session deck flow.',
        bullets: ['Title slide', 'Agenda', 'Section transitions'],
      },
      {
        id: uuidv4(),
        title: 'Core Slides',
        objective: 'Build content + visuals from session, files, and optional web.',
        bullets: ['Concept slides', 'Examples', 'Visual aids'],
      },
      {
        id: uuidv4(),
        title: 'Summary and Speaker Notes',
        objective: 'Prepare recap and presenter script.',
        bullets: ['Summary slide', 'Q&A slide', 'Speaker script notes'],
      },
    ]
  }
  return [
    {
      id: uuidv4(),
      title: 'Data Collection',
      objective: 'Gather structured data with citations and timestamps.',
      bullets: ['Input data map', 'Source validation', 'Timestamp capture'],
    },
    {
      id: uuidv4(),
      title: 'Analysis Sheets',
      objective: 'Build tables, formulas, and chart-ready sheets.',
      bullets: ['Raw data sheet', 'Analysis sheet', 'Summary sheet'],
    },
    {
      id: uuidv4(),
      title: 'Insights and References',
      objective: 'Provide trends, findings, and confidence ranking.',
      bullets: ['Trend summary', 'Chart references', 'Citation confidence'],
    },
  ]
}

export function buildDefaultCitations(): CitationItem[] {
  return [
    {
      id: uuidv4(),
      title: 'Session Context',
      timestamp: Date.now(),
      confidence: 'unknown',
      note: 'Initial plan generated before retrieval stage.',
    },
  ]
}

export function createInitialPlan(session: Session, type: DocumentType, options?: PlanBuildOptions): DocumentPlan {
  const latestPrompt = getLatestUserPrompt(session)
  return {
    language: options?.language || 'en',
    includeImages: options?.includeImages ?? true,
    requireCitations: true,
    requestImageGenerationConfirmation: options?.requestImageGenerationConfirmation ?? false,
    summary: getDefaultSummary(type, latestPrompt),
    sections: getDefaultSections(type),
    citations: buildDefaultCitations(),
  }
}
