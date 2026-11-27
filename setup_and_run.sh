#!/usr/bin/env bash
# One-command setup: Python venv + deps, frontend deps, quick profile run.
set -euo pipefail
cd "$(dirname "$0")"
PY=${PYTHON:-python3}
$PY -c 'import sys; assert sys.version_info >= (3,11), "Python 3.11+ required"'
command -v node >/dev/null || { echo "Node.js 20+ is required (https://nodejs.org)"; exit 1; }
[ -d .venv ] || $PY -m venv .venv
# shellcheck disable=SC1091
source .venv/bin/activate 2>/dev/null || source .venv/Scripts/activate
pip install --upgrade pip >/dev/null
pip install -r requirements.txt
( cd frontend && (npm ci || npm install) )
python run_project.py --profile "${1:-quick}"
echo
echo "Done. Preview the site with:  source .venv/bin/activate && python run_project.py --serve"
