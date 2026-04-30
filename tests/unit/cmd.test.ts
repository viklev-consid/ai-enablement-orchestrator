import { describe, expect, it } from 'vitest'
import type { CommandModule } from 'yargs'
import { cmd } from '../../src/cli/cmd.js'

describe('cmd()', () => {
  it('returns the input object unchanged at runtime (identity)', () => {
    const input: CommandModule<object, { foo: string }> = {
      command: 'test',
      describe: 'A test command',
      builder: (y) => y.option('foo', { type: 'string', default: 'bar' }),
      handler: async (_args) => {},
    }

    const result = cmd(input)

    expect(result).toBe(input)
  })
})
