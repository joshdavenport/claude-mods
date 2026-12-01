// A port of the engine's own word picking for spell checking (Claude Code
// 2.1.334), so the words checked here are the words it underlines. Keep it in
// step when the engine's changes.

/**
 * A word of the draft the engine's spell checking looks at, and where it
 * stands in the draft (UTF-16 offsets, `end` exclusive).
 */
export type Word = { word: string; start: number; end: number }

const WORD = /\p{L}[\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*/gu

/**
 * Code: a fenced block (run to its closing fence or the end) or an inline span
 * (to its closing backtick, the line's end or the text's).
 */
const CODE = /(``+)[\s\S]*?(?:\1|$)|`[^`\n]*(?:`|\n|$)/g

/**
 * Scripts written without spaces between words, which a checker can't split.
 */
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u

/**
 * Whether `word` has the shape of one spell checking checks: 2 to 64 code
 * units, lowercase after its first letter (so no camelCase or acronyms), in a
 * script written with spaces.
 */
function isChecked(word: string): boolean {
  const rest = word.slice(1)

  return (
    word.length >= 2 && word.length <= 64 && rest === rest.toLowerCase() && !UNSPACED.test(word)
  )
}

/**
 * Punctuation prose puts around a word, stripped from a token's ends before
 * it is judged code-like.
 */
const AROUND = String.raw`[\s.,;:!?"'\u2018\u2019\u201c\u201d\u00ab\u00bb()[\]{}<>\u2014\u2013\u2026*_~-]`
const AROUND_ENDS = new RegExp(`^${AROUND}+|${AROUND}+$`, 'gu')

/**
 * Opening quotes, brackets and emphasis, stripped from a token's start before
 * its own start is judged.
 */
const OPENERS = /^["'\u2018\u2019\u201c\u201d\u00ab\u00bb([{*_~]+/u

/**
 * A token starting as a flag (`-`), a dotfile (`.env`) or a tag (`<div>`).
 */
const CODE_START = /^(?:-|\.\p{L}|<\/?\p{L}[^<>]*>)/u

/**
 * A character, or a dot before a letter, no prose word holds: what marks a
 * path, an address, an expression or a token with digits.
 */
const CODE_CHAR = /[0-9_/\\@#=<>{}[\]()|~^$%*+:;`]|\.\p{L}/u

/**
 * Whether the whitespace-delimited token of `text` around `start`..`end` reads
 * as prose rather than as a flag, path, address, tag or other code.
 */
function isProse(text: string, start: number, end: number): boolean {
  let from = start
  let to = end

  while (from > 0 && !/\s/.test(text.charAt(from - 1))) from--
  while (to < text.length && !/\s/.test(text.charAt(to))) to++

  const token = text.slice(from, to)

  return (
    !CODE_START.test(token.replace(OPENERS, '')) && !CODE_CHAR.test(token.replace(AROUND_ENDS, ''))
  )
}

/**
 * What may stand between a word and the caret while the word is still being
 * typed: nothing, or apostrophes.
 */
const TYPING = /^['’]*$/

/**
 * The words of `text` the engine's spell checking checks with the caret at
 * `cursor`, in order. The word the caret sits right after is still being
 * typed, so it is left out.
 */
export function wordsOf(text: string, cursor: number): Word[] {
  const code = [...text.matchAll(CODE)].map(({ 0: span, index }) => ({
    start: index,
    end: index + span.length,
  }))

  return [...text.matchAll(WORD)]
    .map(({ 0: word, index: start }) => ({ word, start, end: start + word.length }))
    .filter(({ word }) => isChecked(word))
    .filter(({ start, end }) => !code.some(span => span.start < end && start < span.end))
    .filter(({ start, end }) => isProse(text, start, end))
    .filter(({ end }) => !(cursor >= end && TYPING.test(text.slice(end, cursor))))
}
