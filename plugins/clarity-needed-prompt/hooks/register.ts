import type { EngineInterface, On } from 'claude-code'

/**
 * The slash command that fills the box from the latest reply on demand.
 */
const COMMAND = 'clarity-needed-prompt'

/**
 * The heading of clarity's closing section, alone on its line: a markdown
 * heading, or a bold line, the colon optional (`**What I need from you:**`).
 */
const HEADING = /^(?:#{1,6}[ \t]+What I need from you|\*\*What I need from you:?\*\*)[ \t]*$/

/**
 * A top-level item of a numbered list, its number at the start of the line;
 * the match is the item's text.
 */
const ITEM = /(?<=^\d+[.)][ \t]+).*/

/**
 * An item that asks nothing (`1. [[Done]] **Nothing needed** from you…`):
 * "Nothing" first, after any pills and bold.
 */
const NOTHING = /^(?:\[\[[^\]]*\]\][ \t]*)*\**nothing\b/i

/**
 * A grilling question (`❓ **Q1**`, `❓ Q1.`), the signal grill-q-prompt fills
 * the box on. Hooks in one tier run in no order a plugin sets, so when a reply
 * holds both, this mod stands aside rather than race it for the empty box.
 */
const GRILL_QUESTION = /❓[ \t]*(?:\*\*)?Q/

/**
 * A code fence's opening or closing line; its first character is the kind.
 */
const FENCE = /^[ \t]*(?:`{3,}|~{3,})/

/**
 * The lines of `text`, each line of a fenced code block (fences included)
 * blanked, so what it quotes is never read as a heading or an item.
 */
function linesOutsideCode(text: string): string[] {
  let fence: string | undefined

  return text.split('\n').map(line => {
    const kind = FENCE.exec(line)?.[0].trim()[0]

    if (kind !== undefined && (fence === undefined || fence === kind)) {
      fence = fence === undefined ? kind : undefined

      return ''
    }

    return fence === undefined ? line : ''
  })
}

/**
 * The answer template for a reply: an `N. ` line per item of its closing
 * "What I need from you" list, or undefined when it has none.
 */
function templateOf(answer: string): string | undefined {
  const lines = linesOutsideCode(answer)
  const start = lines.findLastIndex(line => HEADING.test(line))

  if (start === -1) {
    return undefined
  }

  const count = lines
    .slice(start + 1)
    .map(line => ITEM.exec(line)?.[0])
    .filter(item => item !== undefined && !NOTHING.test(item)).length

  return count === 0 ? undefined : Array.from({ length: count }, (_, i) => `${i + 1}. `).join('\n')
}

/**
 * The template last put in the box, until the person's first edit after it:
 * the box leaves the cursor at its end, and that edit is the one that may
 * be moved to the first line. Every other edit stops at this check.
 */
let filled: string | undefined

/**
 * Puts `template` in the box in place of what's there, remembering it for
 * the first edit after.
 *
 * @param $ the engine
 * @param template the answer template
 * @returns whether the box took it
 */
async function fill($: EngineInterface, template: string): Promise<boolean> {
  const { isFilled } = await $.prompt.fill({ text: template, mode: 'replace' })

  filled = isFilled ? template : undefined

  return isFilled
}

/**
 * Registers the `turn.complete` hook: when a reply closes with a numbered
 * "What I need from you" list, the prompt box gets an `N. ` line for each
 * item, ready to answer in.
 *
 * Also registers `/clarity-needed-prompt`, which does the same for the latest
 * reply on demand, whatever the box holds.
 *
 * And a `prompt.edit` hook: typing straight into a template just filled
 * lands at the end of the first line rather than of the box, where the fill
 * left the cursor. Moving the cursor first, or any edit to the box but the
 * first, goes through as made.
 *
 * @param on the engine's registrar
 */
export function register(on: On): void {
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    // A subagent's reply never reaches the person, and an interrupted one may
    // have been cut off mid-list.
    if (e.agentId !== undefined || e.reason !== 'answer' || GRILL_QUESTION.test(e.answer)) {
      return result
    }

    const template = templateOf(e.answer)

    if (template !== undefined && (await $.prompt.read()).text.trim() === '') {
      await fill($, template)
    }

    return result
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: COMMAND,
      description: 'Fill the prompt box with the latest reply\'s "What I need from you" list',
    })

    return next(e)
  })

  // The recovery for a turn that didn't fill the box (a stray key in it, a
  // session resumed, or a grilling reply this mod stood aside for): the
  // latest reply's template, over whatever is there.
  on('command.run', { command: COMMAND }, async $ => {
    const latest = (await $.session.messages()).findLast(
      ({ role, text }) => role === 'assistant' && text !== '',
    )
    const template = latest && templateOf(latest.text)

    if (template === undefined) {
      return {
        text: 'The latest reply has no "What I need from you" list.',
        isTextDisplayOnly: true,
      }
    }

    return {
      text: (await fill($, template)) ? 'Filled the prompt box.' : "Couldn't fill the prompt box.",
      isTextDisplayOnly: true,
    }
  })

  on('prompt.edit', ($, e, next) => {
    if (filled === undefined) {
      return next(e)
    }

    const template = filled

    filled = undefined

    if (
      e.text !== template ||
      e.inputText === '' ||
      e.start !== template.length ||
      e.end !== template.length
    ) {
      return next(e)
    }

    const at = template.indexOf('\n')
    const firstLineEnd = at === -1 ? template.length : at

    return {
      text: template.slice(0, firstLineEnd) + e.inputText + template.slice(firstLineEnd),
      cursor: firstLineEnd + e.inputText.length,
    }
  })
}
