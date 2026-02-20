import { beforeEach, describe, expect, test } from 'vitest'
import type { Session } from 'src/shared/types'
import { documentJobStore } from '@/stores/documentJobStore'
import { confirmPlanningJob, createPlanningJob } from './actions'

function resetStore() {
  documentJobStore.setState({ jobs: {} })
}

function mockSession(): Session {
  return {
    id: 'session-job-1',
    name: 'Session Job',
    type: 'chat',
    messages: [
      {
        id: 'u1',
        role: 'user',
        contentParts: [{ type: 'text', text: 'create a doc please' }],
      },
      {
        id: 'a1',
        role: 'assistant',
        contentParts: [{ type: 'text', text: 'ok' }],
      },
    ],
  }
}

describe('document generation actions', () => {
  beforeEach(() => {
    resetStore()
  })

  test('createPlanningJob creates planning job with initial plan', () => {
    const session = mockSession()
    const job = createPlanningJob(session, 'word')

    expect(job.sessionId).toBe(session.id)
    expect(job.type).toBe('word')
    expect(job.status).toBe('awaiting_confirmation')
    expect(job.plan).toBeDefined()
    expect(job.plan?.requestImageGenerationConfirmation).toBe(true)
  })

  test('confirmPlanningJob enforces Word image confirmation when required', () => {
    const session = mockSession()
    const job = createPlanningJob(session, 'word')

    expect(() => confirmPlanningJob(job.id)).toThrowError('Please confirm Word image generation before continuing')

    const confirmed = confirmPlanningJob(job.id, { wordImageConfirmed: true })
    expect(confirmed.status).toBe('queued')
  })
})
