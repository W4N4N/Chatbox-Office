import { describe, expect, test } from 'vitest'
import type { Session } from 'src/shared/types'
import { createInitialPlan, getLatestUserPrompt } from './planner'

function mockSession(): Session {
  return {
    id: 's1',
    name: 'Session 1',
    type: 'chat',
    messages: [
      {
        id: 'm1',
        role: 'user',
        contentParts: [{ type: 'text', text: 'first prompt' }],
      },
      {
        id: 'm2',
        role: 'assistant',
        contentParts: [{ type: 'text', text: 'response' }],
      },
      {
        id: 'm3',
        role: 'user',
        contentParts: [{ type: 'text', text: 'latest prompt for file generation' }],
      },
    ],
  }
}

describe('document planner', () => {
  test('uses latest user message as primary prompt', () => {
    const latest = getLatestUserPrompt(mockSession())
    expect(latest).toBe('latest prompt for file generation')
  })

  test('creates word plan with confirmation option', () => {
    const plan = createInitialPlan(mockSession(), 'word', {
      language: 'en',
      includeImages: true,
      requestImageGenerationConfirmation: true,
    })

    expect(plan.language).toBe('en')
    expect(plan.includeImages).toBe(true)
    expect(plan.requestImageGenerationConfirmation).toBe(true)
    expect(plan.summary.toLowerCase()).toContain('word plan')
    expect(plan.sections.length).toBeGreaterThan(0)
    expect(plan.citations.length).toBeGreaterThan(0)
  })
})
