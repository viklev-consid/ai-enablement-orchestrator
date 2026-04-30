import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { resolve } from 'node:path'

const cliPath = resolve(import.meta.dirname, '../../src/cli/index.ts')
const tsxBin = resolve(import.meta.dirname, '../../node_modules/.bin/tsx')

function runCli(args: string[]): { stdout: string; stderr: string; exitCode: number } {
  try {
    const stdout = execFileSync(tsxBin, [cliPath, ...args], {
      encoding: 'utf8',
      env: { ...process.env, AI_GATEWAY_API_KEY: undefined },
    })
    return { stdout, stderr: '', exitCode: 0 }
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; status?: number }
    return {
      stdout: e.stdout ?? '',
      stderr: e.stderr ?? '',
      exitCode: e.status ?? 1,
    }
  }
}

describe('CLI smoke tests', () => {
  it('analyze command exits 0 and echoes args', () => {
    const { stdout, exitCode } = runCli(['analyze', './tmp', '--output', './out'])
    expect(exitCode).toBe(0)
    expect(stdout).toContain('./tmp')
    expect(stdout).toContain('./out')
  })

  it('--help exits 0', () => {
    const { exitCode, stdout } = runCli(['--help'])
    expect(exitCode).toBe(0)
    expect(stdout).toContain('analyze')
  })
})
