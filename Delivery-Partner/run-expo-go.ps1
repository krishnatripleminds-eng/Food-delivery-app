$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
pnpm exec expo start --go --host lan --port 8084
