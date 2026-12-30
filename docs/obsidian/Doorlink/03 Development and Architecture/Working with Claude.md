---
project: Doorlink
tags: [doorlink, architecture]
updated: 2026-12-30
---

# Working with Claude

Back to [[Development and Architecture]].

## The everyday loop

1. Open a Claude Code session on `mizlaa/doorlink` and say what you want in plain words. It reads the project rules from `CLAUDE.md` first.
2. Claude works on its own branch, tests it and pushes.
3. After the move, every push gets a private preview link.
4. You look at the preview and ask for a merge to `main`.
5. The new version is built and waits. It goes live when you press **Promote to Production**.

## Good requests

- Say who it is for and what should happen: "When a customer cancels, tell the business by email."
- Attach a screenshot with the spot marked.
- Say what must not change.

## What Claude needs from you

- Keys go into the service's own settings page. Never paste one into a chat.
- To let Claude write to this vault: Claude desktop app, Settings, Claude Code, Remote Control, then share the vault folder.
- To let Claude read Replit: sign in to Replit again in claude.ai connector settings.

The longer version is [WORKFLOW.md](https://github.com/mizlaa/doorlink/blob/main/WORKFLOW.md).
