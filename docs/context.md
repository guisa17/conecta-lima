# Project context

Open the [field guide](index.md) first. Follow the [roadmap](roadmap.md), [repository design](adr/0001-monorepo.md) and [context decision](adr/0002-project-context.md) as needed. GitHub and Codex read the same Markdown. Both local tools below are optional.

## Navigate and maintain the vault

For the stable vault, open **docs** in the long-lived Desktop clone of Conecta Lima in Obsidian as an [existing vault](https://help.obsidian.md/vault). Open `index.md` and follow links or inspect backlinks in the [local graph](https://help.obsidian.md/plugins/graph). In temporary worktrees, read the files directly. Do not register those folders as personal vaults. The Desktop vault reflects its own checked-out branch. After a PR merges, update that clone to see the new notes.

For new links, use relative paths with the `.md` extension. In this vault only, you can disable Wikilinks, select relative paths and point the built-in Templates plugin at `templates`. Alternatively, copy a template into the corresponding folder below. Create the folder on first use. Keeping notes one level below the vault root preserves the template links.

| Start from                            | Save a public note as          | Include                                   |
| ------------------------------------- | ------------------------------ | ----------------------------------------- |
| [Source](templates/source.md)         | `sources/topic.md`             | Dated evidence, rights and gaps           |
| [Experiment](templates/experiment.md) | `experiments/topic.md`         | Inputs, baseline, results and uncertainty |
| [Handoff](templates/handoff.md)       | `handoffs/YYYY-MM-DD-issue.md` | Verified state and next action            |

Link the finished note from its topic or the field guide. Keep private material outside the checkout. Review staged files before publishing. Obsidian settings and trash are local.

## Resume with Codex

Start a session at the active worktree root. Ask `$conecta-context` to resume an issue, prepare a handoff or trace a symbol. The project skill lives at `.agents/skills/conecta-context/SKILL.md`. If discovery is unavailable, open that file directly. No global skill, hook or vault connection is needed.

Check the branch, last commits, issue and PR against the latest linked handoff. At a milestone, update the field guide with what shipped, remaining uncertainty and the next check. Use a handoff for longer work that must survive a session boundary. Keep transient chat out of Git.

## Build and query the local code graph

Use Node.js 24 and [Graphify](https://github.com/Graphify-Labs/graphify) 0.9.32. If `graphify` is absent, create a worktree-local environment with Python 3.13 and uv. From the repository root in PowerShell run

```powershell
uv venv --python 3.13 graphify-out/venv
uv pip install --python graphify-out/venv/Scripts/python.exe graphifyy==0.9.32
$env:PATH = "$PWD/graphify-out/venv/Scripts;$env:PATH"
```

On POSIX use `graphify-out/venv/bin/python` and `export PATH="$PWD/graphify-out/venv/bin:$PATH"`. Only the PATH step is needed in subsequent shells. Package installation may need network access. Extraction and queries use local code without API keys.

From the active worktree root, review staged changes under the code roots before using the graph. Never stage private material or stage changes solely to index them.

```sh
git diff --cached -- scripts test apps packages
pnpm graph validTitle
```

The single query builds the graph when missing and reuses it while the selected paths, Git blob IDs and helper code match. Staged additions, edits, renames and deletions invalidate the cache. A commit with identical inputs needs no rebuild. Unstaged edits and untracked files are invisible. For a phrase, quote the entire query. Run `pnpm graph` without a term to force a refresh, including after changing Graphify versions. The equivalent direct command is `node scripts/refresh-graph.mjs validTitle`.

Expect the definition in `scripts/title.mjs` and the import in `test/title.test.mjs`. Verify them and the assertion calls with `git grep -n -F validTitle -- scripts test`. If a tool or input is missing or extraction fails, fall back to search. Never rely on the previous graph after a failure.

### What the helper reads

Today the graph covers only `scripts/` and `test/`. The web app keeps its files directly under `apps/web`, outside the `src/` folders the rule below accepts.

- Regular Git index blobs under `scripts/`, `test/` and the `src/`, `test/` or `tests/` folders of individual workspaces in `apps/` and `packages/`. It accepts `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts` and `.tsx` with simple ASCII paths.
- The path rules in `scripts/refresh-graph.mjs` exclude hidden files, symlinks, submodules and names associated with private notes, credentials, raw data, fixtures, dependencies and generated output. They cannot detect secrets embedded in ordinary source files. Review new roots and exclusions with the regression tests.
- Limits are 256 files, 512 KiB per blob and 8 MiB total. The extractor sees only a temporary copy under ignored `graphify-out/`. Its Git ignore bypass applies only to that snapshot. No hooks, watchers, semantic analysis or model configuration are required.
- The helper checks AST provenance and file coverage before replacing `graphify-out/conecta.json`. Keep it local to the worktree. See the [comparison and repeat procedure](graph-benchmark.md) for known omissions and costs.
