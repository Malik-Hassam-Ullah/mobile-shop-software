param([switch]$Demo,[switch]$Native)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
if ($Native) {
 if ((node -p "process.versions.node.split('.')[0]") -ne '24' -or (pnpm -v) -ne '11.25.0') { throw 'Use Node 24 and pnpm 11.25.0' }
 & "$PSScriptRoot\local-test.ps1"
 $expected="DATABASE_URL=postgresql://localtest:$((Get-Content .local/password -Raw).Trim())@127.0.0.1:55483/erp_dev"
 if ((Get-Content .env) -cnotcontains $expected -or $env:DATABASE_URL) {throw 'Native setup requires the generated .env and no external DATABASE_URL'}
 $env:DATABASE_URL=$expected.Substring(13)
 $env:NODE_ENV='development'
 $env:APP_ORIGIN='http://127.0.0.1:5173'
 pnpm install --frozen-lockfile
 if ($LASTEXITCODE) {throw 'Dependency installation failed'}
 foreach ($task in @('generate','db:migrate') + $(if ($Demo) {@('db:seed:demo')} else {@()})) {
   pnpm run $task
   if ($LASTEXITCODE) {throw "Failed $task"}
 }
 pnpm dev
} elseif ($Demo) {
 node scripts/setup.mjs --demo
} else {
 node scripts/setup.mjs
}
exit $LASTEXITCODE
