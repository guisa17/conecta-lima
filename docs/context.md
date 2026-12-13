# Project context

Open the [field guide](index.md) first. Follow the [roadmap](roadmap.md), [repository design](adr/0001-monorepo.md) and [context decision](adr/0002-project-context.md) as needed. GitHub and Codex read the same Markdown. Both local tools below are optional.

## Navigate and maintain the vault

In Obsidian, open the **docs** folder of a long-lived checkout as an [existing vault](https://help.obsidian.md/vault). Open `index.md` and follow links or inspect backlinks in the [local graph](https://help.obsidian.md/plugins/graph). In temporary worktrees, read the files directly. Do not register those folders as personal vaults.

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

```sh
graphify --version
git diff --cached -- scripts/check-docs.mjs scripts/title.mjs test/title.test.mjs
node scripts/refresh-graph.mjs
graphify query validTitle --graph graphify-out/conecta.json
graphify explain validTitle --graph graphify-out/conecta.json
```

Review the staged diff for sensitive content before building. The helper reads only the three named Git index entries, including staged edits. Unstaged edits, untracked files, notes, raw data, environment files and old outputs stay outside its temporary snapshot. It runs local code-only extraction without clustering and checks source paths and AST provenance before replacing the graph. Never run the ignore bypass on the checkout itself.

Run the same refresh after a commit, branch change or staging update. If it fails, treat any previous graph as stale. Search unstaged code directly. Expect `scripts/title.mjs` to define `validTitle` and `test/title.test.mjs` to import it. Verify against the files, including actual calls. For example, `git grep -n -F validTitle -- scripts test` also shows assertions. See the [comparison and repeat procedure](graph-benchmark.md) before expanding coverage.
