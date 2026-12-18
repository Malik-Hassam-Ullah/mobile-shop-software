$ErrorActionPreference='Stop'
Set-Location "$PSScriptRoot\.."
$bin='C:\Program Files\PostgreSQL\18\bin'
$dir=Join-Path $PWD '.local'
New-Item -ItemType Directory -Force $dir | Out-Null
function Invoke-PgTool($exe,[string[]]$options){
 & "$bin\$exe.exe" @options
 if($LASTEXITCODE){throw "$exe failed"}
}
if(!(Test-Path "$dir\pg\PG_VERSION")){
 $key=[guid]::NewGuid().ToString('N')+[guid]::NewGuid().ToString('N')
 Set-Content "$dir\password" $key -Encoding ascii
 Invoke-PgTool initdb @('-D',"$dir\pg",'-U','localtest','-A','scram-sha-256','-E','UTF8','--locale=C',"--pwfile=$dir\password")
}
$env:PGPASSWORD=Get-Content "$dir\password"
$env:PGPORT=55483
$env:PGHOST='127.0.0.1'
$env:PGUSER='localtest'
if(!(Test-Path "$dir\pg\postmaster.pid")){
 Invoke-PgTool pg_ctl @('start','-w','-D',"$dir\pg",'-l',"$dir\server.log",'-o','-p 55483 -h 127.0.0.1')
}
foreach($name in 'erp_test','erp_dev'){
 $exists=Invoke-PgTool psql @('-d','postgres','-Atc',"SELECT 1 FROM pg_database WHERE datname='$name'")
 if(!$exists){Invoke-PgTool createdb @($name)}
}
$url="postgresql://localtest:$($env:PGPASSWORD)@127.0.0.1:55483"
if(!(Test-Path .env)){
 Set-Content .env "DATABASE_URL=$url/erp_dev`nTEST_DATABASE_URL=$url/erp_test`nAPP_ORIGIN=http://127.0.0.1:5173`nNODE_ENV=development" -Encoding ascii
}
