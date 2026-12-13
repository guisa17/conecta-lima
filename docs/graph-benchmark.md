# Search and Graphify on the same code

## Measured results

At commit `47de9af46f111ba6c57f27cbbb9c9e0320381762`, both tools used the same five Git index blobs. We ran three consecutive rounds on Windows with Node.js 24.14.0, Python 3.13.5 and Graphify 0.9.32. Each cell gives **Git / Graphify**. Time is median wall time including process startup. Graph queries include the freshness check and exclude the separately timed rebuild.

| Lookup                                              | Expected files                    | File hits | Milliseconds | UTF-8 bytes | Output tokens |
| --------------------------------------------------- | --------------------------------- | --------- | ------------ | ----------- | ------------- |
| `validTitle` definition and test importer           | title.mjs, title.test.mjs         | 2 / 2     | 154 / 2586   | 361 / 975   | 96 / 279      |
| `readmes` language checks                           | check-docs.mjs                    | 1 / 1     | 153 / 2997   | 313 / 1042  | 92 / 310      |
| `BASE_SHA` diff base                                | check-docs.mjs                    | 1 / 0     | 188 / 2734   | 143 / 25    | 42 / 5        |
| `selectInputs` definition, caller and test importer | refresh-graph.mjs, graph.test.mjs | 2 / 2     | 165 / 2508   | 589 / 3271  | 171 / 954     |

Forced rebuilds took 9197, 4232 and 4679 ms. Each produced 14 nodes and 35 edges. Neither method returned unrelated project files. Source inspection confirmed the call to `selectInputs` in `scripts/refresh-graph.mjs` line 73 and the import in `test/graph.test.mjs` line 12. The graph showed the import at `test/title.test.mjs` line 3 but omitted the assertion calls at lines 10 and 22. It missed the environment property at `scripts/check-docs.mjs` lines 26 and 29.

## Interpretation and limits

Start with text search here. The graph made imports and a caller explicit, but it took longer on all four queries and returned more tokens on each successful lookup. The five tokens for `BASE_SHA` describe a failed lookup. These counts cover command output only. Full model context, billing and human verification time were unobserved. No savings estimate follows from this tiny corpus of known names.

## Repeat on one revision

1. Follow the [setup](context.md). Record the revision, tool versions and reviewed input paths. Verify `git diff --cached 47de9af -- scripts test apps packages` is empty to reproduce these inputs.
2. Run `node scripts/refresh-graph.mjs` once per round. Check the unique node source paths in `graphify-out/conecta.json` against the list below. For each term in table order, substitute it in both commands. Repeat three rounds without clearing OS caches.

```sh
git grep --cached -n -F validTitle -- scripts/check-docs.mjs scripts/refresh-graph.mjs scripts/title.mjs test/graph.test.mjs test/title.test.mjs
node scripts/refresh-graph.mjs validTitle
```

3. Time each process with Python's `time.perf_counter_ns()` around `subprocess.run(args, capture_output=True, check=True)`. Separately decode stdout as UTF-8 and normalize CRLF to LF. Count `len(text.encode("utf-8"))` bytes and `len(tiktoken.get_encoding("o200k_base").encode(text))` tokens with tiktoken 0.14.0. The optional tokenizer may download its vocabulary on first use. No model call is needed.
4. Compare paths and missed dependencies against source and tests. Record failures, individual rebuild times and median query times. Keep estimates separate.

When parser, router and map share a schema, freeze the expected files before timing. Trace a service field from ingestion to rendering, identify callers affected by a schema change and find reversed-trip tests. Include human verification time and actual context counts if available. Reconsider default use only if navigation gains offset refresh cost without missing critical dependencies.
