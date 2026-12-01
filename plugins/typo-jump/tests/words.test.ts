import { describe, expect, test } from 'claude-code/testing'

import { wordsOf } from '../hooks/words'

/**
 * The words spell checking checks in `text`, the caret at its start so none
 * counts as being typed.
 */
const checked = (text: string) => wordsOf(text, 0).map(({ word }) => word)

describe('wordsOf', () => {
  test('finds each word and where it stands', () => {
    expect(wordsOf("don't wrold", 0)).toEqual([
      { word: "don't", start: 0, end: 5 },
      { word: 'wrold', start: 6, end: 11 },
    ])
  })

  test('skips words inside inline code and fenced code', () => {
    expect(checked('run `fooo barr` then\n```\nconst wrold\n```\nend')).toEqual([
      'run',
      'then',
      'end',
    ])
  })

  test('skips single letters, words over 64 letters, mixed case and scripts without spaces', () => {
    const long = 'a'.repeat(65)

    expect(checked(`a ${long} useState HTTP Wrold 日本語 ok`)).toEqual(['Wrold', 'ok'])
  })

  test('skips words in flags, paths, addresses, tags, dotfiles and tokens with digits, not in punctuated prose', () => {
    expect(
      checked('--flagg ~/src/fo.ts user@exampel.com <divv> .envv v2beta "helo," (wrold) endd.'),
    ).toEqual(['helo', 'wrold', 'endd'])
  })
})
