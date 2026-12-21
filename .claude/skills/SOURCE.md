# Vendored skills

The skill folders here (except any added locally) come from
[emilkowalski/skills](https://github.com/emilkowalski/skills), MIT licensed
(see `LICENSE-emilkowalski`).

- Upstream commit: `82d613b` (2026-12-17)
- Imported: 2026-12-21

To update, re-clone upstream, review the diff, and copy `skills/*` over these folders.

## NVIDIA skills

- `nvidia-skill-finder/` from [NVIDIA/skills](https://github.com/NVIDIA/skills)
  commit `9ff0dca` (2026-12-19). CC-BY-4.0 and Apache-2.0 (license files in the folder).
  Evals, benchmark, signature and Codex-only files left out.
- `skill-inspector/` from [NVIDIA/SkillSpector](https://github.com/NVIDIA/SkillSpector)
  commit `c41a67a` (2026-12-18). Apache-2.0. Uses the `skillspector` CLI when it is
  installed and falls back to a manual review when it isn't.
