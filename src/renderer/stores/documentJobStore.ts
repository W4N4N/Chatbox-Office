import { v4 as uuidv4 } from 'uuid'
import { createStore, useStore } from 'zustand'
import type { DocumentJob, DocumentJobError, DocumentJobStatus, DocumentOutput, DocumentPlan, DocumentType } from 'src/shared/types'

type DocumentJobState = {
  jobs: Record<string, DocumentJob>
}

type DocumentJobActions = {
  createJob: (payload: { sessionId: string; type: DocumentType; latestUserPrompt: string }) => DocumentJob
  updateStatus: (jobId: string, status: DocumentJobStatus) => void
  setPlan: (jobId: string, plan: DocumentPlan) => void
  setOutput: (jobId: string, output: DocumentOutput) => void
  setError: (jobId: string, error: DocumentJobError) => void
  cancelJob: (jobId: string) => void
  removeJob: (jobId: string) => void
}

function updateTimestamp<T extends { updatedAt: number }>(target: T): T {
  return {
    ...target,
    updatedAt: Date.now(),
  }
}

export const documentJobStore = createStore<DocumentJobState & DocumentJobActions>()((set, get) => ({
  jobs: {},

  createJob: ({ sessionId, type, latestUserPrompt }) => {
    const now = Date.now()
    const job: DocumentJob = {
      id: uuidv4(),
      sessionId,
      type,
      status: 'queued',
      createdAt: now,
      updatedAt: now,
      latestUserPrompt,
    }
    set((state) => ({
      jobs: {
        ...state.jobs,
        [job.id]: job,
      },
    }))
    return job
  },

  updateStatus: (jobId, status) => {
    const existing = get().jobs[jobId]
    if (!existing) {
      return
    }
    set((state) => ({
      jobs: {
        ...state.jobs,
        [jobId]: updateTimestamp({
          ...existing,
          status,
        }),
      },
    }))
  },

  setPlan: (jobId, plan) => {
    const existing = get().jobs[jobId]
    if (!existing) {
      return
    }
    const nextStatus = existing.status === 'ready' || existing.status === 'failed' ? existing.status : 'awaiting_confirmation'
    set((state) => ({
      jobs: {
        ...state.jobs,
        [jobId]: updateTimestamp({
          ...existing,
          plan,
          status: nextStatus,
          error: undefined,
        }),
      },
    }))
  },

  setOutput: (jobId, output) => {
    const existing = get().jobs[jobId]
    if (!existing) {
      return
    }
    set((state) => ({
      jobs: {
        ...state.jobs,
        [jobId]: updateTimestamp({
          ...existing,
          output,
          status: 'ready',
          error: undefined,
        }),
      },
    }))
  },

  setError: (jobId, error) => {
    const existing = get().jobs[jobId]
    if (!existing) {
      return
    }
    set((state) => ({
      jobs: {
        ...state.jobs,
        [jobId]: updateTimestamp({
          ...existing,
          error,
          status: 'failed',
        }),
      },
    }))
  },

  cancelJob: (jobId) => {
    const existing = get().jobs[jobId]
    if (!existing) {
      return
    }
    if (existing.status === 'ready' || existing.status === 'failed') {
      return
    }
    set((state) => ({
      jobs: {
        ...state.jobs,
        [jobId]: updateTimestamp({
          ...existing,
          status: 'canceled',
        }),
      },
    }))
  },

  removeJob: (jobId) => {
    set((state) => {
      const next = { ...state.jobs }
      delete next[jobId]
      return { jobs: next }
    })
  },
}))

export function useDocumentJobStore<U>(selector: Parameters<typeof useStore<typeof documentJobStore, U>>[1]) {
  return useStore(documentJobStore, selector)
}
