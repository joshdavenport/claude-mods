import { describe, expect, test, type Engine } from 'claude-code/testing'

import { editIn, messageOf, promptBoxOf } from './fixtures/prompt-box'

/**
 * A main-loop turn that ended in `answer`, every other field filler.
 */
const turnOf = (answer: string) => ({
  answer,
  durationMs: 0,
  isAborted: false,
  turnId: 'turn-1',
  reason: 'answer' as const,
})

/**
 * A session starting at the terminal, then the person running
 * `/clarity-needed-prompt` there.
 */
const runCommand = async ($: Engine) => {
  await $.session.start({ cwd: '/work', surface: null, isInteractive: true })

  return $.command.run({
    command: 'clarity-needed-prompt',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
}

/**
 * The person typing `inputText` at `at` in `text` (the end, unless given),
 * the caret there.
 */
const typingOf = (text: string, inputText: string, at = text.length) => ({
  origin: { kind: 'composer' as const },
  text,
  cursor: at,
  start: at,
  end: at,
  inputText,
})

/**
 * A reply as clarity's rules shape it: a report, then the closing section.
 */
const REPLY = [
  '**Result:** [[Implement]] The build moved to Vite.',
  '',
  '## What I need from you',
  '',
  '1. [[Decision]] Drop legacy browsers? I would. **Next:** I will draft it.',
  '2. [[Needs you]] Add `VITE_KEY` to the dashboard, then reply "done".',
].join('\n')

describe('register', () => {
  test('a closing list fills the empty box with a line per item', async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete(turnOf(REPLY))

    expect(fills.map(({ text, mode }) => ({ text, mode }))).toEqual([
      { text: '1. \n2. ', mode: 'replace' },
    ])
  })

  test('a bold heading, with or without a colon, counts', async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete(turnOf('Done.\n\n**What I need from you**\n\n1. Push it?'))
    await $.turn.complete(turnOf('Done.\n\n**What I need from you:**\n\n1. Push it?\n2. Tag it?'))

    expect(fills.map(({ text }) => text)).toEqual(['1. ', '1. \n2. '])
  })

  test("an item's sub-list and code block are part of it", async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete(
      turnOf(
        [
          '## What I need from you',
          '',
          '1. Approve the breakdown. Specifically:',
          '   1. Is the granularity right?',
          '   2. Should 5 wait on 4?',
          '2. Run this and paste what it prints:',
          '',
          '```',
          '1. not an item',
          '```',
          '',
          'The work is finished otherwise.',
        ].join('\n'),
      ),
    )

    expect(fills.map(({ text }) => text)).toEqual(['1. \n2. '])
  })

  test('an item saying nothing is needed asks nothing', async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete(
      turnOf('## What I need from you\n\n1. Nothing needed from you right now. The work is done.'),
    )
    await $.turn.complete(
      turnOf('## What I need from you\n\n1. [[Done]] **Nothing needed** from you; it shipped.'),
    )

    expect(fills).toEqual([])
  })

  test('a grilling round is left to grill-q-prompt', async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete(
      turnOf(
        [
          '❓ **Q1** - **Storage**: Where do drafts live?',
          '',
          '## What I need from you',
          '',
          '1. Answer Q1.',
        ].join('\n'),
      ),
    )
    await $.turn.complete(turnOf('❓ Q1. Which port?\n\n## What I need from you\n\n1. Answer Q1.'))

    expect(fills).toEqual([])
  })

  test('a draft in the box is kept', async ($, on) => {
    const { fills } = promptBoxOf(on, { draft: 'actually, one thing first' })

    await $.turn.complete(turnOf(REPLY))

    expect(fills).toEqual([])
  })

  test("a subagent's reply leaves the box alone", async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete({ ...turnOf(REPLY), agentId: 'agent-1' })

    expect(fills).toEqual([])
  })

  test('an interrupted reply leaves the box alone', async ($, on) => {
    const { fills } = promptBoxOf(on)

    await $.turn.complete({ ...turnOf(REPLY), isAborted: true, reason: 'aborted' })

    expect(fills).toEqual([])
  })

  describe('/clarity-needed-prompt', () => {
    test("fills the box from the latest reply's list, over a draft", async ($, on) => {
      const { fills } = promptBoxOf(on, {
        draft: 'stray',
        messages: [
          messageOf('assistant', '## What I need from you\n\n1. Old ask?'),
          messageOf('user', '1. yes'),
          messageOf('assistant', REPLY),
          messageOf('user', '/clarity-needed-prompt'),
        ],
      })

      await runCommand($)

      expect(fills.map(({ text, mode }) => ({ text, mode }))).toEqual([
        { text: '1. \n2. ', mode: 'replace' },
      ])
    })

    test('fills from a grilling reply too', async ($, on) => {
      const { fills } = promptBoxOf(on, {
        messages: [
          messageOf(
            'assistant',
            '❓ **Q1** - **Port**: Which?\n\n## What I need from you\n\n1. Answer Q1.',
          ),
        ],
      })

      await runCommand($)

      expect(fills.map(({ text }) => text)).toEqual(['1. '])
    })

    test('a latest reply with no list leaves the box alone', async ($, on) => {
      const { fills } = promptBoxOf(on, {
        messages: [
          messageOf('assistant', REPLY),
          messageOf('user', '1. yes\n2. done'),
          messageOf('assistant', '## What I need from you\n\nNothing needed from you right now.'),
        ],
      })

      const { text } = await runCommand($)

      expect(fills).toEqual([])
      expect(text).toBe('The latest reply has no "What I need from you" list.')
    })
  })

  describe('typing into the template', () => {
    test('the first key lands after 1.', async ($, on) => {
      promptBoxOf(on)

      await $.turn.complete(turnOf(REPLY))

      expect(await editIn($, typingOf('1. \n2. ', 'y'))).toEqual({ text: '1. y\n2. ', cursor: 4 })
    })

    test('after a cursor move, typing lands where the person put it', async ($, on) => {
      promptBoxOf(on)

      await $.turn.complete(turnOf(REPLY))
      await editIn($, typingOf('1. \n2. ', '', 0))

      expect(await editIn($, typingOf('1. \n2. ', 'y'))).toEqual({ text: '1. \n2. y', cursor: 8 })
    })

    test('a template the person typed themselves is theirs', async ($, on) => {
      promptBoxOf(on)

      expect(await editIn($, typingOf('1. \n2. ', 'y'))).toEqual({ text: '1. \n2. y', cursor: 8 })
    })
  })
})
