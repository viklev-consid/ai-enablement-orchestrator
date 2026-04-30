import { describe, expect, it } from 'vitest'
import yargs from 'yargs'
import analyzeCommand from '../../src/cli/commands/analyze.js'

describe('analyze command builder', () => {
  it('declares a required path positional', async () => {
    const instance = yargs().command(analyzeCommand)
    const parsed = await instance.parse('analyze /some/repo')
    expect((parsed as Record<string, unknown>)['path']).toBe('/some/repo')
  })

  it('defaults output to ./reports', async () => {
    const instance = yargs().command(analyzeCommand)
    const parsed = await instance.parse('analyze /some/repo')
    expect((parsed as Record<string, unknown>)['output']).toBe('./reports')
  })

  it('defaults verbose to false', async () => {
    const instance = yargs().command(analyzeCommand)
    const parsed = await instance.parse('analyze /some/repo')
    expect((parsed as Record<string, unknown>)['verbose']).toBe(false)
  })

  it('accepts --output override', async () => {
    const instance = yargs().command(analyzeCommand)
    const parsed = await instance.parse('analyze /some/repo --output ./out')
    expect((parsed as Record<string, unknown>)['output']).toBe('./out')
  })

  it('accepts --verbose flag', async () => {
    const instance = yargs().command(analyzeCommand)
    const parsed = await instance.parse('analyze /some/repo --verbose')
    expect((parsed as Record<string, unknown>)['verbose']).toBe(true)
  })
})
