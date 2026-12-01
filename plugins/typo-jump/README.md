# typo-jump

![typo-jump in a Claude Code session](../../docs/showcase/typo-jump.png)

A Claude Code mod for fixing typos in the prompt box. Press **Ctrl+W** and the
caret jumps to the start of the next misspelled word, the ones spell checking
underlines. After the last one it wraps back to the first. Above, Ctrl+W
jumped to "chek" (Claude Code drops a word's underline while the caret is on
it); the next press goes to "failes".

## Install

```
/plugin install typo-jump --marketplace joshdavenport/claude-mods
```

See the [repository README](../../README.md#install) for installing every mod, or from a local checkout.

## Why Ctrl+W

Plugins can't add keys of their own, and in vim mode no normal-mode key
reaches them, so `]s` is out of reach. A plugin only sees keys that edit the
box, so the jump takes over Ctrl+W (delete the word before the caret), which
works the same in insert mode and in the normal editor.

While typo-jump is on, Ctrl+W no longer deletes a word. With spell checking
off it does again, as usual.

## What counts as a typo

The words the red underline marks. typo-jump reuses Claude Code's rules for
which words to check (it skips code spans, paths, flags, addresses, tags,
camelCase, acronyms and the word you're still typing) and runs the same
checker with the same dictionary, so the two agree.

- **No typo:** the caret stays put.
- **At the very start of the box:** Ctrl+W does nothing. With nothing before
  the caret to delete, the editor never reports the key. Move one character
  in first.

## Requirements

- **Spell checking on**, in your user settings (`~/.claude/settings.json`):

  ```json
  "spellcheck": { "enabled": true, "language": "en_GB" }
  ```

  `checker` picks `aspell`, `hunspell` or `ispell`; left out (or `auto`),
  the first of those installed is used, as Claude Code picks.

- **A spell checker on your `PATH`**: `brew install aspell` on macOS.
- **Workspace trust.** Hooks modules don't load until a workspace's trust
  dialog is accepted.

## Develop

Run `pnpm test` and `pnpm lint` from the repository root; see its [README](../../README.md#develop).
`hooks/words.ts` is a port of how Claude Code 2.1.334 picks words to check:
when the underlines and the jumps disagree, compare it with the engine's.
