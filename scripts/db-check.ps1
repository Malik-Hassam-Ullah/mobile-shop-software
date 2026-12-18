$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
$env:PGPASSWORD=Get-Content .local/password
$commands=@('BEGIN;', 'CREATE SCHEMA verify_erp;', 'SET LOCAL search_path TO verify_erp;')
Get-ChildItem packages/database/migrations/*/migration.sql | Sort-Object FullName | ForEach-Object { $commands+=Get-Content $_.FullName -Raw }
Get-ChildItem tests/*.sql | ForEach-Object { $commands+=Get-Content $_.FullName -Raw }
$commands+='ROLLBACK;'
$commands | & 'C:\Program Files\PostgreSQL\18\bin\psql.exe' -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55483 -U localtest -d erp_test
if($LASTEXITCODE){throw 'Postgres validation failed'}
