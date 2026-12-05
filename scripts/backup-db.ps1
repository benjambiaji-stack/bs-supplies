param(
  [string]$SuperUser = 'postgres',
  [string]$SuperPassword,
  [string]$OutDir = "database\backups"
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
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outDir = Join-Path $root $OutDir
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outFile = Join-Path $outDir "$($coords['PGDATABASE'])-$stamp.dump"
$env:PGPASSWORD = $SuperPassword
& pg_dump -h $coords['PGHOST'] -p $coords['PGPORT'] -U $SuperUser -d $coords['PGDATABASE'] -Fc -f $outFile
$code = $LASTEXITCODE
Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
if ($code -ne 0) { throw "pg_dump failed (exit $code)" }
$size = (Get-Item $outFile).Length
Write-Host "OK $outFile ($([math]::Round($size/1KB,1)) KB)"

