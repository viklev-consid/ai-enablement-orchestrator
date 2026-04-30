import { vi } from 'vitest'

vi.mock('@ai-sdk/gateway')

if (process.env['AI_GATEWAY_API_KEY']) {
  throw new Error(
    'AI_GATEWAY_API_KEY must not be set during tests. Unset it to prevent accidental real LLM calls.'
  )
}
