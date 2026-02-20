import type { DocumentType, Session } from 'src/shared/types'
import { documentJobStore } from '@/stores/documentJobStore'
import { createInitialPlan } from './planner'

export function createPlanningJob(session: Session, type: DocumentType) {
  const latestUserPrompt = [...session.messages]
    .reverse()
    .find((m) => m.role === 'user')
    ?.contentParts.filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')

  const job = documentJobStore.getState().createJob({
    sessionId: session.id,
    type,
    latestUserPrompt: latestUserPrompt?.trim() || '',
  })

  documentJobStore.getState().updateStatus(job.id, 'planning')
  const plan = createInitialPlan(session, type, {
    language: 'en',
    includeImages: true,
    requestImageGenerationConfirmation: type === 'word',
  })
  documentJobStore.getState().setPlan(job.id, plan)
  return documentJobStore.getState().jobs[job.id]
}
