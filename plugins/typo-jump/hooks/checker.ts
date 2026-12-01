/**
 * The spell checkers the engine's spell checking runs, in pipe mode (`-a`).
 */
export type Checker = 'aspell' | 'hunspell' | 'ispell'

const CHECKERS: readonly Checker[] = ['aspell', 'hunspell', 'ispell']

/**
 * The command that starts `checker` in pipe mode on `language`'s dictionary
 * (its own default when absent), as the engine starts it.
 */
export function argvOf(checker: Checker, language?: string): string[] {
  switch (checker) {
    case 'aspell':
      return [
        'aspell',
        '-a',
        '--encoding=utf-8',
        '--sug-mode=ultra',
        ...(language ? [`--lang=${language}`] : []),
      ]
    case 'hunspell':
      return ['hunspell', '-a', '-i', 'utf-8', ...(language ? ['-d', language] : [])]
    case 'ispell':
      return ['ispell', '-a', ...(language ? ['-d', language] : [])]
  }
}

/**
 * The words a pipe-mode reply calls misspelled: its `&` (with suggestions)
 * and `#` (without) lines, the word their second field. Undefined when
 * `reply` lacks the `@(#)` banner every pipe-mode checker opens with.
 */
export function misspelledIn(reply: string): Set<string> | undefined {
  if (!reply.startsWith('@(#)')) {
    return undefined
  }

  const words = reply
    .split('\n')
    .filter(line => line.startsWith('& ') || line.startsWith('# '))
    .map(line => line.split(' ')[1] ?? '')

  return new Set(words)
}

/**
 * The `spellcheck` settings block, when it turns spell checking on: the
 * checkers to try, in order, and the dictionary to check against.
 */
export type Spellcheck = { checkers: readonly Checker[]; language?: string }

/**
 * A dictionary name the engine passes on: letters, digits, `_`, `-`, `.`,
 * `@`, never leading with `-` (which a checker would read as an option).
 */
const LANGUAGE = /^[\p{L}\p{N}_.@][\p{L}\p{N}_.@-]*$/u

/**
 * `value`, the `spellcheck` key of the settings, when it turns spell checking
 * on (`enabled: true`, as the engine requires); undefined otherwise. A
 * checker it doesn't name, or names as `auto`, is the first of aspell,
 * hunspell and ispell installed, as the engine picks.
 */
export function spellcheckOf(value: unknown): Spellcheck | undefined {
  if (
    typeof value !== 'object' ||
    value === null ||
    !('enabled' in value) ||
    value.enabled !== true
  ) {
    return undefined
  }

  const checker = 'checker' in value && CHECKERS.find(name => name === value.checker)
  const language =
    'language' in value && typeof value.language === 'string' ? value.language.trim() : ''

  return {
    checkers: checker ? [checker] : CHECKERS,
    ...(LANGUAGE.test(language) && { language }),
  }
}
