# PowerShell 7. Only for a NEW disposable local database. Never connects to Neon.
param(
  [Parameter(Mandatory)][string]$Dump,
  [Parameter(Mandatory)][ValidatePattern('^manati_test_[a-z0-9_]+$')][string]$Database,
  [int]$Port=5432,
  [string]$User='postgres',
  [string]$PgBin="$env:ProgramFiles\PostgreSQL\16\bin",
  [string]$RestoreBin="$env:ProgramFiles\QGIS 3.44.5\bin"
)
$ErrorActionPreference='Stop'
$source=(Resolve-Path -LiteralPath $Dump).Path
$expected=(Get-Content -LiteralPath "$source.sha256" -First 1).Split(' ')[0]
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $expected) { throw 'SHA-256 não confere.' }
$env:PGCLIENTENCODING='UTF8'
$env:PGHOSTADDR='127.0.0.1'
$env:PGSERVICE=$null
$OutputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$target=@('-h','127.0.0.1','-p',"$Port",'-U',$User)
& "$PgBin\createdb.exe" @target -E UTF8 $Database
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar um banco de teste novo.' }
$tmp=Join-Path $env:TEMP ("manati-"+[guid]::NewGuid()+'.sql')
try {
  & "$RestoreBin\pg_restore.exe" --no-owner --no-acl --schema=public --schema=manati --file=$tmp $source
  if ($LASTEXITCODE -ne 0) { throw 'Erro de leitura do dump.' }
  # Only omit unsupported Neon attribute metadata and the PG17 timeout setting.
  & {
    'CREATE SCHEMA manati;'
    Get-Content -LiteralPath $tmp -Encoding utf8 |
      Where-Object { $_ -notmatch '^SET transaction_timeout =' -and $_ -notmatch '^ALTER TABLE ONLY .* ALTER COLUMN .* SET \(pg_attver=[0-9]+\);$' }
    'SELECT count(*) AS projetos FROM public.project_state;'
    'SELECT count(*) AS tanques FROM manati.tanques WHERE ordem IS NOT NULL;'
    'SELECT count(*) AS correcoes FROM public.correcao_saldo;'
  } | & "$PgBin\psql.exe" @target -d $Database -X -1 -v ON_ERROR_STOP=1 -v VERBOSITY=terse -f -
  if ($LASTEXITCODE -ne 0) { throw 'Falha na restauração isolada.' }
} finally {
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp }
}
