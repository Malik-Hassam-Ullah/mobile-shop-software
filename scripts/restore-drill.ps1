# Windows local fixture only. This script never targets erp_dev or a production database.
$ErrorActionPreference = 'Stop'
Set-Location "$PSScriptRoot\.."
$bin = 'C:\Program Files\PostgreSQL\18\bin'
$env:PGHOST = '127.0.0.1'
$env:PGPORT = '55483'
$env:PGUSER = 'localtest'
$env:PGPASSWORD = Get-Content '.local/password'
$target = 'erp_drill_' + [guid]::NewGuid().ToString('N')
$archive = Join-Path $PWD ".local/$target.dump"
$clock = [Diagnostics.Stopwatch]::StartNew()
function Invoke-DrillTool($tool,[string[]]$options) {
 & "$bin\$tool.exe" @options
 if ($LASTEXITCODE) {throw "$tool failed"}
}
$tenant = Invoke-DrillTool psql @('-X','-At','-d','erp_test','-c','SELECT name FROM organizations')
if (($tenant -join ',') -cne 'Demo Mobile Retail') {throw 'Requires the single fictional test organization'}
Invoke-DrillTool pg_dump @('-Fc','-f',$archive,'erp_test')
$checksum=(Get-FileHash -Algorithm SHA256 $archive).Hash
Invoke-DrillTool createdb @($target)
Invoke-DrillTool pg_restore @('--single-transaction','--exit-on-error','--no-owner','--no-privileges','-d',$target,$archive)
Invoke-DrillTool psql @('-X','-v','ON_ERROR_STOP=1','-d',$target,'-f','scripts/reconcile.sql')
if ((Get-FileHash -Algorithm SHA256 $archive).Hash -cne $checksum) {throw 'Archive changed during verification'}
Write-Output "Verified isolated fixture $target in $($clock.Elapsed.TotalSeconds) seconds. Local SHA256 $checksum"

