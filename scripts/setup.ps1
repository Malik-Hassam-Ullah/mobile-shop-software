param([switch]$Demo)
$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
node scripts/setup.mjs $(if ($Demo) {'--demo'})
exit $LASTEXITCODE
