import 'dotenv/config'
import yargs from 'yargs'
import { hideBin } from 'yargs/helpers'
import analyzeCommand from './commands/analyze.js'

function formatError(error: unknown): string {
  return `Error: ${error instanceof Error ? error.message : String(error)}`
}

try {
  await yargs(hideBin(process.argv))
    .strict()
    .demandCommand(1, 'Please provide a command.')
    .command(analyzeCommand)
    .help()
    .parseAsync()
} catch (error) {
  console.error(formatError(error))
  process.exit(1)
}
