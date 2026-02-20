import { beforeEach, describe, expect, test } from 'vitest'
import { documentJobStore } from './documentJobStore'

function resetStore() {
  documentJobStore.setState({ jobs: {} })
}

describe('documentJobStore', () => {
  beforeEach(() => {
    resetStore()
  })

  test('creates and updates lifecycle', () => {
    const created = documentJobStore.getState().createJob({
      sessionId: 'session-1',
      type: 'word',
      latestUserPrompt: 'build a word doc',
    })

    expect(created.status).toBe('queued')

    documentJobStore.getState().updateStatus(created.id, 'planning')
    documentJobStore.getState().setPlan(created.id, {
      language: 'en',
      includeImages: true,
      requireCitations: true,
      requestImageGenerationConfirmation: false,
      summary: 'plan',
      sections: [],
      citations: [],
    })

    const planned = documentJobStore.getState().jobs[created.id]
    expect(planned.status).toBe('awaiting_confirmation')
    expect(planned.plan?.summary).toBe('plan')

    documentJobStore.getState().setOutput(created.id, {
      fileName: 'output.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      storageKey: 'file-key',
      createdAt: Date.now(),
    })

    const ready = documentJobStore.getState().jobs[created.id]
    expect(ready.status).toBe('ready')
    expect(ready.output?.fileName).toBe('output.docx')
  })

  test('sets failure and cancellation safely', () => {
    const created = documentJobStore.getState().createJob({
      sessionId: 'session-2',
      type: 'excel',
      latestUserPrompt: 'build excel',
    })

    documentJobStore.getState().setError(created.id, {
      code: 'NO_WEB_DATA',
      message: 'Web data unavailable offline',
    })

    const failed = documentJobStore.getState().jobs[created.id]
    expect(failed.status).toBe('failed')
    expect(failed.error?.code).toBe('NO_WEB_DATA')

    documentJobStore.getState().cancelJob(created.id)
    expect(documentJobStore.getState().jobs[created.id].status).toBe('failed')
  })
})
