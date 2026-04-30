import { cmd } from '../cmd.js'

export default cmd({
  command: 'analyze <path>',
  describe: 'Analyse a codebase and generate assessment report',
  builder: (yargs) =>
    yargs
      .positional('path', {
        type: 'string',
        demandOption: true,
        describe: 'Path to the repository to analyse',
      })
      .option('output', {
        type: 'string',
        default: './reports',
        describe: 'Directory to write the report to',
      })
      .option('verbose', {
        type: 'boolean',
        default: false,
        describe: 'Print verbose output',
      }),
  handler: async (args) => {
    console.log(JSON.stringify({ path: args['path'], output: args.output, verbose: args.verbose }, null, 2))
  },
})
