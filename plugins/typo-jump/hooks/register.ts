import type { On } from 'claude-code'

import { argvOf, misspelledIn, spellcheckOf } from './checker'
import { wordsOf } from './words'

/**
 * Registers the `prompt.edit` hook: Ctrl+W, the editor's delete-word key,
 * instead moves the caret to the start of the next misspelled word (the
 * ones spell checking underlines), wrapping back to the first. With no
 * misspelled word the box stays as it is; with spell checking off, Ctrl+W
 * deletes a word as usual.
 *
 * @param on the engine's registrar
 */
export function register(on: On): void {
  on('prompt.edit', async ($, e, next) => {
    if (e.key?.key !== 'w' || e.key.ctrl !== true) {
      return next(e)
    }

    const spellcheck = spellcheckOf(await $.settings.read({ key: 'spellcheck' }))

    if (spellcheck === undefined) {
      return next(e)
    }

    const words = wordsOf(e.text, e.cursor)
    const stdin = `^${words.map(({ word }) => word).join(' ')}\n`

    for (const checker of spellcheck.checkers) {
      const reply = await $.process
        .run(argvOf(checker, spellcheck.language), { stdin })
        .catch(() => undefined)
      const misspelled = reply && misspelledIn(reply.stdout)

      if (misspelled === undefined) {
        continue
      }

      const typos = words.filter(({ word }) => misspelled.has(word))
      const target = typos.find(({ start }) => start > e.cursor) ?? typos[0]

      return { text: e.text, cursor: target?.start ?? e.cursor }
    }

    return { text: e.text, cursor: e.cursor }
  })
}
