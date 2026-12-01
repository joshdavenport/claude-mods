import type { On, PromptEditInput, ProcessRunResult } from 'claude-code'
import type { Engine, EngineCall } from 'claude-code/testing'

/**
 * The person's edit in the prompt box, through every plugin's `prompt.edit`
 * hook and the test's beneath. The test engine raises `prompt.edit`, but its
 * `Engine` type lists only the `prompt` calls a plugin may make, so the noun
 * is widened by that one event here.
 *
 * @param $ the test's engine
 * @param e the edit
 * @returns the box after it
 */
export const editIn = ($: Engine, e: PromptEditInput) =>
  ($ as Engine & { prompt: { edit: EngineCall<'prompt.edit'> } }).prompt.edit(e)

/**
 * Ctrl+W pressed in `text` with the caret at `cursor` (the end, unless
 * given): the editor's delete-word splice, as a session hands it over.
 */
export function ctrlWIn(text: string, cursor = text.length): PromptEditInput {
  const start = text.slice(0, cursor).search(/\S*\s*$/)

  return {
    origin: { kind: 'composer' },
    key: { key: 'w', ctrl: true },
    text,
    cursor,
    start,
    end: cursor,
    inputText: '',
  }
}

/**
 * The person typing `inputText` at the end of `text`.
 */
export function typingIn(text: string, inputText: string): PromptEditInput {
  return {
    origin: { kind: 'composer' },
    key: { key: inputText },
    text,
    cursor: text.length,
    start: text.length,
    end: text.length,
    inputText,
  }
}

/**
 * What the world beneath the plugin holds: the `spellcheck` settings block,
 * the checkers on the PATH, and the words they call misspelled.
 */
export type World = {
  spellcheck?: { enabled?: boolean; checker?: string; language?: string }
  installed?: readonly string[]
  misspelled?: readonly string[]
}

/**
 * Stands in for the engine under the plugin: answers `settings.read` with
 * `spellcheck`, and `process.run` as an ispell-compatible checker in pipe
 * mode (`-a`) would, flagging `misspelled`, or rejecting as a command not on
 * the PATH does when `installed` lacks it; every command run is kept for the
 * test to read. Also answers `prompt.edit` as core does, applying the splice.
 *
 * @param on the test's `on`
 * @param world the settings and the checker's verdicts
 * @returns the argument vectors the plugin ran, in order
 */
export function promptBoxOf(
  on: On,
  {
    spellcheck = { enabled: true },
    installed = ['aspell', 'hunspell', 'ispell'],
    misspelled = [],
  }: World = {},
): { runs: string[][] } {
  const runs: string[][] = []

  on('settings.read', () => ({ value: { spellcheck } }))
  on('process.run', ($, e) => {
    runs.push([...e.argv])

    const [command = ''] = e.argv

    if (!installed.includes(command)) {
      throw new Error(`Executable not found in $PATH: "${command}"`)
    }

    return { value: checkerReply(e.init?.stdin ?? '', misspelled) }
  })
  on('prompt.edit', ($, e) => ({
    text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end),
    cursor: e.start + e.inputText.length,
  }))

  return { runs }
}

/**
 * An ispell pipe-mode reply: the banner, then for each input line a verdict
 * per word (`*` correct, `# word offset` misspelled with no suggestions) and
 * a blank line. A `^` prefix escapes a line from being read as a command.
 */
function checkerReply(stdin: string, misspelled: readonly string[]): ProcessRunResult {
  const lines = stdin.split('\n').filter(line => line !== '')
  const verdicts = lines.map(line => {
    const words = line.replace(/^\^/, '').split(' ')
    let offset = 0

    return [
      ...words.map(word => {
        const verdict = misspelled.includes(word) ? `# ${word} ${offset}` : '*'

        offset += word.length + 1

        return verdict
      }),
      '',
    ].join('\n')
  })

  return {
    exitCode: 0,
    stdout: [
      '@(#) International Ispell Version 3.1.20 (but really Aspell 0.60.8)',
      ...verdicts,
    ].join('\n'),
    stderr: '',
    isStdoutTruncated: false,
    isStderrTruncated: false,
  }
}
