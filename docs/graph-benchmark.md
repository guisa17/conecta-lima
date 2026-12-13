# Search and Graphify on the bootstrap code

## Measured results

On commit `7562e1ac9f6f7b231cbb31e606e5fd11f2d7b8d4`, both methods read the same three Git index blobs. The new refresh helper was outside the measured corpus. Windows, Node.js 24.14.0, Python 3.13.5 and Graphify 0.9.32. Three consecutive rounds with warm caches and no cache reset. Times are median wall milliseconds per command including process startup. Output sizes are UTF-8 bytes of stdout after converting CRLF to LF.

| Task and search term                              | Expected files            | Git hits | Graph hits | Git ms | Graph ms | Git bytes | Graph bytes |
| ------------------------------------------------- | ------------------------- | -------: | ---------: | -----: | -------: | --------: | ----------: |
| Find definition and test importer of `validTitle` | title.mjs, title.test.mjs |      2/2 |        2/2 |    164 |     2213 |       361 |         975 |
| Locate paired language checks via `readmes`       | check-docs.mjs            |      1/1 |        1/1 |    169 |     2080 |       313 |        1042 |
| Locate the diff base via `BASE_SHA`               | check-docs.mjs            |      1/1 |        0/1 |    128 |     1983 |       143 |          25 |

Graph rebuilds took 3424, 3503 and 2886 ms, producing six nodes and twelve edges. The query times exclude rebuilding. Neither method returned unrelated project files. The graph exposed the import at `test/title.test.mjs` line 3. It did not show the assertion calls at lines 10 and 22 or index the environment property at `scripts/check-docs.mjs` lines 26 and 29. Inspecting the code established these expectations.

## Interpretation and limits

Use text search first here. The graph missed one task and took longer on every query. The tiny corpus, local process overhead and known symbol names limit generalization. Output bytes measure returned text only. Model context tokens, human investigation time and future savings were not measured or estimated.

## Repeat on one revision

1. Follow the [setup](context.md). Record `git rev-parse HEAD`, tool versions and the reviewed input list. Confirm the index matches that commit for all inputs. To reproduce the baseline on a later checkout, verify `git diff --cached 7562e1a -- scripts/check-docs.mjs scripts/title.mjs test/title.test.mjs` is empty.
2. Run `node scripts/refresh-graph.mjs` once per round. For each term in table order, run both commands below, substituting the same term. Time each process separately using Node's `performance.now()` around `spawnSync`. Capture stdout and count bytes with `Buffer.byteLength(stdout.replaceAll("\r\n", "\n"))` using UTF-8 strings. Repeat three times.
3. Check paths, references and missed dependencies against source and tests. Record medians, individual build times and tool failures. Keep estimates separate from measurements.

```sh
git grep --cached -n -F validTitle -- scripts/check-docs.mjs scripts/title.mjs test/title.test.mjs
graphify query validTitle --graph graphify-out/conecta.json
```

When parser, router and map share a schema, review the new inputs and freeze expected files before timing. Trace a service field from ingestion to rendering, identify callers affected by a schema change and find reversed-trip tests. Include human verification time and actual context counts if available. Reconsider default use only if navigation gains offset refresh cost without missing critical dependencies.
