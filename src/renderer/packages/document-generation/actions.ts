import type { DocumentPlan, DocumentType, Session } from 'src/shared/types'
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

export function updatePlanningJob(jobId: string, plan: DocumentPlan) {
  documentJobStore.getState().setPlan(jobId, plan)
  return documentJobStore.getState().jobs[jobId]
}

export function confirmPlanningJob(jobId: string, options?: { wordImageConfirmed?: boolean }) {
  const job = documentJobStore.getState().jobs[jobId]
  if (!job || !job.plan) {
    throw new Error('Planning job not found or plan is missing')
  }

  if (
    job.type === 'word' &&
    job.plan.includeImages &&
    job.plan.requestImageGenerationConfirmation &&
    !options?.wordImageConfirmed
  ) {
    throw new Error('Please confirm Word image generation before continuing')
  }

  documentJobStore.getState().updateStatus(jobId, 'queued')
  return documentJobStore.getState().jobs[jobId]
}
