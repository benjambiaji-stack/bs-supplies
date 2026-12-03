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
$code = $LASTEXITCODE
Remove-Item Env:\PGPASSWORD
if ($code -ne 0) { throw "pg_restore failed (exit $code)" }
Write-Host "OK"
