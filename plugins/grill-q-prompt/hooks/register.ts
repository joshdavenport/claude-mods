import type { EngineInterface, On } from 'claude-code'

/**
 * The slash command that fills the box from the latest reply on demand.
 */
const COMMAND = 'grill-q-prompt'

/**
 * A question as the grilling skill opens one (`❓ **Q1** - **title**: …`),
 * bold or not, any case, optionally in a numbered round (`❓ R2-Q1`) or
 * lettered as a follow-up (`❓ Q2a`); the label is the match.
 *
 * clarity-needed-prompt stands aside for replies holding `❓ Q`, so a reply
 * with both a round and a "What I need from you" list fills from here.
 */
const QUESTION = /(?<=❓\s*\**)(?:R\d+-)?Q\d+[a-z]?\b/gi

/**
 * The answer template for a reply: a line per question it asks, labelled as
 * asked but lowercase (`q1. `, `r2-q1. `), in the order first asked, or
 * undefined when it asks none.
 */
function templateOf(answer: string): string | undefined {
  const labels = new Set([...answer.matchAll(QUESTION)].map(([label]) => label.toLowerCase()))

  return labels.size === 0 ? undefined : [...labels].map(label => `${label}. `).join('\n')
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
 * Registers the `turn.complete` hook: when a reply asks numbered ❓
 * questions, the prompt box gets a `qN. ` (or `rN-qN. `) line for each,
 * ready to answer in.
 *
 * Also registers `/grill-q-prompt`, which does the same for the latest reply
 * on demand, whatever the box holds.
 *
 * And a `prompt.edit` hook: typing straight into a template just
 * filled lands at the end of the first line rather than of the box, where
 * the fill left the cursor. Moving the cursor first, or any edit to the box but the first,
 * goes through as made.
 *
 * @param on the engine's registrar
 */
export function register(on: On): void {
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    // A subagent's reply never reaches the person, and an interrupted one
    // may have been cut off mid-round.
    if (e.agentId !== undefined || e.reason !== 'answer') {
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
      description: "Fill the prompt box with the latest reply's ❓ questions",
    })

    return next(e)
  })

  // The recovery for a turn that didn't fill the box (a stray key in it, or
  // a session resumed): the latest reply's template, over whatever is there.
  on('command.run', { command: COMMAND }, async $ => {
    const latest = (await $.session.messages()).findLast(
      ({ role, text }) => role === 'assistant' && text !== '',
    )
    const template = latest && templateOf(latest.text)

    if (template === undefined) {
      return { text: 'The latest reply asks no ❓ questions.', isTextDisplayOnly: true }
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
