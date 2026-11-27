.PHONY: setup quick portfolio research test serve deploy clean
setup:     ; bash setup_and_run.sh quick
quick:     ; .venv/bin/python run_project.py --profile quick
portfolio: ; .venv/bin/python run_project.py --profile portfolio
research:  ; .venv/bin/python run_project.py --profile research
test:      ; .venv/bin/python -m pytest -q
serve:     ; .venv/bin/python run_project.py --serve
deploy:    ; bash deploy.sh
clean:     ; .venv/bin/python run_project.py --clean
