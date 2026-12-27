# Release and rollback

The app is published at <https://guisa17.github.io/conecta-lima/> with GitHub Pages. It is an independent pilot, not an ATU service.

## Publish

The `publish` job of [CI](../.github/workflows/ci.yml) runs only for a push to `main` and only after `quality` passes. It uploads the build that passed the UI tests below `/conecta-lima/`, then checks that the site serves the same service worker. No other branch can publish.

The build uses relative paths, so the same files work at the root of a local server and in the Pages folder.

To run the UI tests against the published copy:

```sh
SITE_URL=https://guisa17.github.io/conecta-lima/ pnpm --filter @conecta/web test:ui
```

## How a phone updates

The service worker keeps a complete version for offline use. When a new one is published, the phone downloads it in the background on the next start with a connection. The start after that switches to it. While another tab is open, both keep the old version. To force an update, close the app and open it twice with a connection.

## Roll back

For a lasting fix, revert the squash commit in a pull request. CI tests and publishes the result.

```sh
git switch -c fix/revert-change origin/main
git revert <commit>
```

To restore the previous site first, run the `publish` job of an earlier successful `main` run again. Its build is kept for 90 days.

```sh
gh run list --workflow ci.yml --branch main --event push
gh run view <run-id> --json jobs --jq '.jobs[] | select(.name=="publish") | .databaseId'
gh run rerun --job <job-id>
```

The next merge to `main` publishes the current code again, so also revert the faulty change. Phones move back in the same way as for any update.
