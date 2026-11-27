#!/usr/bin/env bash
# Publishes the built site to GitHub Pages under YOUR personal account.
# Uses your own `gh auth login` session. This script never reads, prints or stores tokens.
set -euo pipefail
cd "$(dirname "$0")"
REPO=${REPO_NAME:-the-last-dose}
command -v gh >/dev/null || { echo "Install the GitHub CLI: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Run 'gh auth login' first (in your own terminal)."; exit 1; }
USER_LOGIN=$(gh api user --jq .login)
echo "Authenticated as: $USER_LOGIN  (repository: $USER_LOGIN/$REPO)"
read -r -p "Is this your PERSONAL account (not a company account)? [y/N] " ok
[ "$ok" = "y" ] || { echo "Aborted."; exit 1; }
[ -f frontend/dist/index.html ] || { echo "Build first: python run_project.py --profile portfolio"; exit 1; }
PROFILE=$(python3 -c 'import json;print(json.load(open("frontend/public/data/meta.json"))["profile"])' 2>/dev/null || echo missing)
if [ "$PROFILE" = "quick" ] || [ "$PROFILE" = "missing" ]; then
  echo "Site data is from the '$PROFILE' profile (smoke test). Run: python run_project.py --profile portfolio"; exit 1; fi

# Secret scan before anything leaves the machine
if grep -RInE "(ghp_|github_pat_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)" --exclude=deploy.sh --exclude-dir={.venv,node_modules,.git,dist} . ; then
  echo "Possible secret found above. Aborting."; exit 1; fi
[ ! -f .env ] || git check-ignore -q .env 2>/dev/null || echo "Note: .env exists; it is gitignored and will not be committed."

[ -d .git ] || git init -b main
git add -A
git diff --cached --quiet || git commit -m "The Last Dose v1.0.0"
if ! git remote get-url origin >/dev/null 2>&1; then
  if gh repo view "$USER_LOGIN/$REPO" >/dev/null 2>&1; then
    git remote add origin "https://github.com/$USER_LOGIN/$REPO.git"
  else
    gh repo create "$USER_LOGIN/$REPO" --public --source . --remote origin --description "Educational pharmaceutical supply chain simulation (fictional network)"
  fi
fi
# Enable Pages via GitHub Actions BEFORE pushing, so the first deploy-pages run can publish
gh api -X POST "repos/$USER_LOGIN/$REPO/pages" -f build_type=workflow >/dev/null 2>&1 || \
gh api -X PUT  "repos/$USER_LOGIN/$REPO/pages" -f build_type=workflow >/dev/null 2>&1 || \
echo "Note: could not enable Pages automatically; set Settings → Pages → Source = GitHub Actions, then re-run the workflow."
git push -u origin main
echo
echo "Pushed. Watch the deploy:  gh run watch --repo $USER_LOGIN/$REPO"
echo "When it finishes, the site URL is shown under Settings → Pages (usually https://$USER_LOGIN.github.io/$REPO/)."
