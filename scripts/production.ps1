param(
    [ValidateSet('install', 'test', 'lint', 'build', 'verify-data', 'seed', 'analysis', 'docker-build', 'compose-up', 'compose-down', 'smoke')]
    [string]$Task = 'test'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

switch ($Task) {
    'install' { python -m pip install -r backend\requirements-dev.txt; Push-Location frontend; npm.cmd ci; Pop-Location }
    'test' { .venv\Scripts\python.exe -m pytest backend\tests -q --basetemp=$root\tmp\backend-production-pytest; Push-Location frontend; npm.cmd run test -- --run; Pop-Location }
    'lint' { ruff check backend; mypy --config-file backend\pyproject.toml backend\app; Push-Location frontend; npm.cmd run format:check; npm.cmd run lint; npm.cmd run typecheck; Pop-Location }
    'build' { Push-Location frontend; npm.cmd run build; Pop-Location }
    'verify-data' { .venv\Scripts\python.exe backend\scripts\verify_data.py }
    'seed' { .venv\Scripts\python.exe backend\scripts\seed_database.py; .venv\Scripts\python.exe backend\scripts\seed_pradan_maps.py }
    'analysis' { .venv\Scripts\python.exe backend\scripts\run_elemental_analysis.py }
    'docker-build' { docker compose build }
    'compose-up' { docker compose up -d }
    'compose-down' { docker compose down }
    'smoke' { .venv\Scripts\python.exe scripts\production_smoke.py }
}
