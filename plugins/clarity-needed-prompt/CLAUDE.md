# clarity-needed-prompt

Fills the empty prompt box with an `N. ` answer template when a reply closes with clarity's numbered "What I need from you" list; `/clarity-needed-prompt` fills it on demand. The root `CLAUDE.md` holds the rules every plugin here shares.

It is grill-q-prompt's sibling: the fill, the command, the first-edit `prompt.edit` hook and `tests/fixtures/prompt-box.ts` are the same design, so a fix to one usually belongs in both. The automatic fill stands aside for any reply containing `❓ Q`, so grill-q-prompt wins replies that hold both.

## Testing

- Behaviour changes go tests first, through `$.turn.complete`, `$.command.run` or `editIn` against `promptBoxOf`.
- **A test hook standing in for a `$` call answers `{ value }`**. A bare result skips the plugin's hook.
- The selector was checked against every "What I need from you" reply in `~/.claude/projects` (1,169 on 2026-12-03). After changing how the list is found, rerun a sweep like that one: the unit tests only cover the shapes someone thought of.

## Verifying against the real binary

As grill-q-prompt's `CLAUDE.md` describes (tmux, Shift+Enter, `capture-pane`), with clarity enabled so the reply ends with the list.
