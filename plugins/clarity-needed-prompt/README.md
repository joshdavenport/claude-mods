# clarity-needed-prompt

![clarity-needed-prompt in a Claude Code session](../../docs/showcase/clarity-needed-prompt.png)

A Claude Code mod for answering what a reply asks of you. It complements
[clarity](../clarity), whose reply rules close every turn with a numbered
"What I need from you" list: when a reply ends with one, the empty prompt
box fills with a line per item, ready to answer in:

```
1.
2.
```

Without clarity (or instructions like its own) replies don't end with that
list, and this mod does nothing.

## Install

```
/plugin install clarity-needed-prompt --marketplace joshdavenport/claude-mods
```

See the [repository README](../../README.md#install) for installing every mod, or from a local checkout.

## When it fills

The list is the numbered one under the reply's last "What I need from you"
heading, as a markdown heading or a bold line of its own, colon optional:

```
## What I need from you

1. [[Decision]] Drop legacy browsers? I'd drop them.
2. [[Needs you]] Add `VITE_KEY` to the dashboard, then reply "done".
```

Only items whose number starts the line count. An item's sub-lists, code
blocks and wrapped lines are part of it, and an item that says it needs
nothing (`1. Nothing needed from you right now.`) isn't counted. A
"What I need from you" inside a sentence isn't the heading.

The box is left alone when:

- the reply asks grilling questions (`❓ Q1`): those are
  [grill-q-prompt](../grill-q-prompt)'s to fill, and the two mods would
  otherwise race for the empty box;
- it already holds text: a draft you started is never overwritten;
- the turn was interrupted, or was a subagent's;
- a dialog is open, or there's no prompt box (`claude -p`, the SDK).

The first thing you type lands after the first label (`1. `). If you move
the cursor before typing, your typing goes where you put it.

## Filling it on demand

`/clarity-needed-prompt` fills the box from the latest reply, replacing
whatever the box holds. It also fills a grilling reply's list, which the
automatic fill leaves to grill-q-prompt. A latest reply without the list
leaves the box as it is.

## Requirements

- **Workspace trust.** Hooks modules don't load until a workspace's trust
  dialog is accepted.

## Develop

Run `pnpm test` and `pnpm lint` from the repository root; see its [README](../../README.md#develop).
