param(
  [Parameter(Mandatory=$true)][string]$File,
  [string]$SuperUser = 'postgres',
  [string]$SuperPassword
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root 'apps\api\.env'
if (-not (Test-Path $envFile)) { throw "Missing $envFile" }
$coords = @{}
Get-Content $envFile | ForEach-Object {
  if ($_ -match '^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$') { $coords[$matches[1]] = $matches[2].Trim() }
}
if (-not $SuperPassword) {
  $sec = Read-Host -Prompt "Password for PostgreSQL superuser '$SuperUser'" -AsSecureString
  $SuperPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
}
$full = Resolve-Path $File -ErrorAction Stop
Write-Host "Restoring $full into $($coords['PGDATABASE']) on $($coords['PGHOST']):$($coords['PGPORT'])"
$env:PGPASSWORD = $SuperPassword
& pg_restore -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] --clean --if-exists --no-owner --no-privileges $full
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed (exit $LASTEXITCODE)" }

Write-Host "Granting privileges to $($coords['PGUSER'])..."
$appUser = $coords['PGUSER']
& psql -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] -v ON_ERROR_STOP=1 -c "GRANT USAGE ON SCHEMA public TO $appUser;"
& psql -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] -v ON_ERROR_STOP=1 -c "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO $appUser;"
& psql -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] -v ON_ERROR_STOP=1 -c "GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO $appUser;"
& psql -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] -v ON_ERROR_STOP=1 -c "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO $appUser;"

Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
Write-Host "OK - restored and granted"
