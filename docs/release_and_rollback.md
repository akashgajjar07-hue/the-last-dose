# Release and rollback, v1.0.4

v1.0.4 is a maintenance release on top of the published v1.0.3 (`92f8989`, tag `v1.0.3`, which stays as the rollback point). No reruns; results unchanged. The push is done from Akash's own Mac as `akashgajjar07-hue`. No step rewrites history or force-pushes.

## What is being released
- Branch `maint-v1.0.4`, release commit tagged `v1.0.4`. Its parent is `92f8989`, so `main` fast-forwards: no merge commit, no conflicts.
- GitHub Pages deploys automatically from `main` via `.github/workflows/deploy-pages.yml` (`npm ci && npm test && npm run build`; a failing data-contract test stops the deploy).

## Release (on Akash's Mac)
```bash
# Bundle: the-intelligent-chain/bundles/the-last-dose-v1.0.4.bundle (check its sha256 first)
shasum -a 256 ~/Downloads/the-last-dose-v1.0.4.bundle
cd ~/path/to/the-last-dose                      # existing clone of akashgajjar07-hue/the-last-dose
git checkout main && git pull --ff-only origin main
git rev-parse --short HEAD                      # expect 92f8989 (v1.0.3)
git fetch ~/Downloads/the-last-dose-v1.0.4.bundle maint-v1.0.4:maint-v1.0.4 refs/tags/v1.0.4:refs/tags/v1.0.4
git merge --ff-only maint-v1.0.4
git push origin main
git push origin v1.0.4
```
Then watch the "deploy-pages" run in the repository's Actions tab, and open https://akashgajjar07-hue.github.io/the-last-dose/ once it finishes (hard refresh). The footer should read "Release v1.0.4".

## Checks after release
- https://akashgajjar07-hue.github.io/the-last-dose/#journey opens at the Medicine journey heading, not further down.
- The journey icons show as line drawings; the footer has no stray "Not obtained.".
- No console errors; `data/diagnostics.json` returns 200 with `"version": "1.0.4"`.

## Rollback (no history rewrite)
```bash
git checkout main && git pull --ff-only origin main
git revert --no-edit v1.0.3..v1.0.4   # new commits that undo v1.0.4
git push origin main                  # Pages redeploys the v1.0.3 content
```
Faster alternative that changes no branch: re-run the last successful "deploy-pages" run from before the release in the Actions tab.

## Not to do
- No `git push --force`, no `git reset --hard` on a shared branch, no deleting branches or tags.
- Do not push from any account other than `akashgajjar07-hue`.
- Do not change Before It Spoils or any other repository as part of this release.
