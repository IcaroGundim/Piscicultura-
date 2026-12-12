# PowerShell 7. Execute in a dedicated process: pwsh -NoProfile -File scripts/backup-neon.ps1
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Set-Location (Split-Path -Parent $PSScriptRoot)
git check-ignore -q -- backups/check.dump
if ($LASTEXITCODE -ne 0) { throw 'A pasta backups deve estar fora do Git.' }
$bin = $env:PG_BIN
if (!$bin) {
  $bin = @("$env:ProgramFiles\PostgreSQL\17\bin", "$env:ProgramFiles\QGIS 3.44.5\bin") |
    Where-Object { Test-Path "$_\pg_dump.exe" } | Select-Object -First 1
}
if (!$bin -or !(Test-Path "$bin\pg_restore.exe")) { throw 'Configure PG_BIN para os utilitários PostgreSQL 17 ou superior.' }
$connection = neonctl.cmd connection-string main --project-id still-bar-98876165 --database-name neondb --role-name neondb_owner
if ($LASTEXITCODE -ne 0 -or !$connection) { throw 'Verifique a sessão do Neon CLI.' }
$uri = [uri]$connection.Trim()
if ($uri.Host -notlike '*.neon.tech' -or $uri.AbsolutePath -ne '/neondb') { throw 'Destino inesperado.' }
$env:PGHOST = $uri.Host
$env:PGPORT = '5432'
$env:PGDATABASE = 'neondb'
$env:PGUSER = 'neondb_owner'
$env:PGSSLMODE = 'require'
$env:PGCHANNELBINDING = 'require'
$env:PGCONNECT_TIMEOUT = '30'
$env:PGOPTIONS = '-c default_transaction_read_only=on'
New-Item -ItemType Directory -Force -Path backups | Out-Null
$name = 'neon-piscicultura_main_neondb_' + (Get-Date -Format 'yyyyMMdd_HHmmss')
$dest = Join-Path (Resolve-Path backups) "$name.dump"
$tmp = Join-Path $env:TEMP "$name-$([guid]::NewGuid()).partial"
try {
  $env:PGPASSWORD = [uri]::UnescapeDataString($uri.UserInfo.Split(':',2)[1])
  & "$bin\pg_dump.exe" -w -Fc --file=$tmp
  if ($LASTEXITCODE -ne 0) { throw 'Falha no pg_dump.' }
  $toc = & "$bin\pg_restore.exe" --list $tmp
  if ($LASTEXITCODE -ne 0 -or !($toc -match 'TABLE DATA public correcao_saldo ')) { throw 'Dump incompleto.' }
  if ($toc -match 'VIEW public project_state ') {
    foreach ($table in 'projeto','unidades','cores','premissas','tanques','lotes','movimentacoes','custos','receitas') {
      if (!($toc -match "TABLE DATA manati $table ")) { throw "Tabela ausente: $table" }
    }
  } elseif (!($toc -match 'TABLE DATA public project_state ')) { throw 'Estado ausente.' }
  & "$bin\pg_restore.exe" --file=NUL $tmp
  if ($LASTEXITCODE -ne 0) { throw 'Falha na leitura do arquivo.' }
  $hash = (Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash
  [IO.File]::Copy($tmp,$dest,$false)
  if ((Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash -ne $hash) { throw 'Cópia inválida.' }
  "$hash  $name.dump" | Set-Content -LiteralPath "$dest.sha256" -Encoding ascii
  Get-Item -LiteralPath $dest | Select-Object Name,Length
} finally {
  $env:PGPASSWORD = $null
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp }
}
