import { describe, expect, test } from 'claude-code/testing'

import { ctrlWIn, editIn, promptBoxOf, typingIn } from './fixtures/prompt-box'

describe('register', () => {
  test('Ctrl+W moves the caret to the start of the next misspelled word', async ($, on) => {
    promptBoxOf(on, { misspelled: ['wrold'] })

    const box = await editIn($, ctrlWIn('hello wrold again', 0))

    expect(box).toEqual({ text: 'hello wrold again', cursor: 6 })
  })

  test('with no misspelled word after the caret, Ctrl+W wraps to the first', async ($, on) => {
    promptBoxOf(on, { misspelled: ['helo', 'wrold'] })

    const box = await editIn($, ctrlWIn('helo wrold again', 7))

    expect(box).toEqual({ text: 'helo wrold again', cursor: 0 })
  })

  test('with no misspelled word, Ctrl+W leaves the box as it was', async ($, on) => {
    promptBoxOf(on)

    const box = await editIn($, ctrlWIn('hello world', 3))

    expect(box).toEqual({ text: 'hello world', cursor: 3 })
  })

  test('with spell checking off, Ctrl+W deletes the word before the caret as usual', async ($, on) => {
    const { runs } = promptBoxOf(on, { spellcheck: { enabled: false }, misspelled: ['wrold'] })

    const box = await editIn($, ctrlWIn('hello wrold'))

    expect(box).toEqual({ text: 'hello ', cursor: 6 })
    expect(runs).toEqual([])
  })

  test('runs the checker the settings name, in their language, as spell checking does', async ($, on) => {
    const { runs } = promptBoxOf(on, {
      spellcheck: { enabled: true, checker: 'hunspell', language: 'en_GB' },
    })

    await editIn($, ctrlWIn('colour'))

    expect(runs).toEqual([['hunspell', '-a', '-i', 'utf-8', '-d', 'en_GB']])
  })

  test('with no checker named, Ctrl+W uses the first of aspell, hunspell and ispell installed', async ($, on) => {
    const { runs } = promptBoxOf(on, { installed: ['ispell'], misspelled: ['wrold'] })

    const box = await editIn($, ctrlWIn('hello wrold', 0))

    expect(box).toEqual({ text: 'hello wrold', cursor: 6 })
    expect(runs.map(([command]) => command)).toEqual(['aspell', 'hunspell', 'ispell'])
  })

  test('skips the word the caret sits right after, which spell checking leaves until it is typed', async ($, on) => {
    promptBoxOf(on, { misspelled: ['wrold'] })

    const box = await editIn($, ctrlWIn('hello wrold', 3))
    const typing = await editIn($, ctrlWIn("hello wrold'", 12))

    expect(box).toEqual({ text: 'hello wrold', cursor: 6 })
    expect(typing).toEqual({ text: "hello wrold'", cursor: 12 })
  })

  test('other keys edit the box as usual', async ($, on) => {
    const { runs } = promptBoxOf(on, { misspelled: ['wrold'] })

    const box = await editIn($, typingIn('hello wrold', 'w'))

    expect(box).toEqual({ text: 'hello wroldw', cursor: 12 })
    expect(runs).toEqual([])
  })
})
