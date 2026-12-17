# Release and rollback, v1.0.3

Akash authorised publication on 17 Dec 2026 once the release checks pass. The push is done from his own Mac as `akashgajjar07-hue`. No step rewrites history or force-pushes.

## What is being released
- Branch `research-fixes`, release commit tagged `v1.0.3` (the earlier candidate `rc-v1.0.3` stays as a rollback point).
- `main` on GitHub is at `861a31a` (the live v1.0.0 site). `main` is an ancestor of `research-fixes`, so the release is a fast-forward: no merge commit, no conflicts.
- GitHub Pages deploys automatically from `main` via `.github/workflows/deploy-pages.yml` (it runs `npm ci && npm test && npm run build`, so a failing data-contract test stops the deploy).

## Before releasing
1. Done: Akash and ATLAS reviewed the preview (8.8/10, conditional approval) and Akash authorised publication.
2. Recommended after release: open the live site on an iPhone and in Safari on a Mac (not testable in the build environment).

## Release (on Akash's Mac)
```bash
# 1. Get the bundle from the project files folder:
#    the-intelligent-chain/bundles/the-last-dose-research-fixes.bundle
cd ~/path/to/the-last-dose            # existing clone of akashgajjar07-hue/the-last-dose
git fetch ~/Downloads/the-last-dose-research-fixes.bundle research-fixes:research-fixes 'refs/tags/*:refs/tags/*'
git log --oneline -3 research-fixes   # check the release candidate commit is on top

# 2. Keep a pointer to the current live version for rollback
git tag v1.0.0-live origin/main
git push origin v1.0.0-live

# 3. Push the branch for review, then fast-forward main
git push origin research-fixes
git checkout main && git pull --ff-only origin main
git merge --ff-only research-fixes
git push origin main --tags     # pushes main plus the v1.0.3 and rc tags from the bundle
```
Then watch the "deploy-pages" run in the repository's Actions tab, and open https://akashgajjar07-hue.github.io/the-last-dose/ once it finishes (hard refresh).

## Checks after release
- First screen shows the "Main finding" box; findings 01 to 07 and the conclusion are present.
- Planning laboratory switches between "Main experiment" and "Exploratory: every combination".
- No console errors; data files load (`/data/diagnostics.json` returns 200).

## Rollback (no history rewrite)
If anything is wrong on the live site:
```bash
git checkout main && git pull --ff-only origin main
git revert --no-edit v1.0.0-live..v1.0.3   # creates new commits that undo the release
git push origin main                        # Pages redeploys the v1.0.0 content
```
Faster alternative that changes no branch: in the repository's Actions tab, re-run the last successful "deploy-pages" run from before the release.

## Not to do
- No `git push --force`, no `git reset --hard` on a shared branch, no deleting branches or tags.
- Do not push from any account other than `akashgajjar07-hue`.
- Do not change Before It Spoils or any other repository as part of this release.
