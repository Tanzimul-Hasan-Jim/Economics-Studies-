param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("start", "status", "stop")]
  [string]$Action
)

$ErrorActionPreference = "Stop"
$pgBin = "C:\Program Files\PostgreSQL\18\bin"
$dataDirectory = Join-Path $env:TEMP "EconomicsStudiesAuditQA"
$port = 55432
$databaseName = "economics_studies_test"
$pgCtl = Join-Path $pgBin "pg_ctl.exe"
$initDb = Join-Path $pgBin "initdb.exe"
$psql = Join-Path $pgBin "psql.exe"
$createDb = Join-Path $pgBin "createdb.exe"

foreach ($requiredPath in @($pgCtl, $initDb, $psql, $createDb)) {
  if (-not (Test-Path -LiteralPath $requiredPath -PathType Leaf)) {
    throw "PostgreSQL utility not found: $requiredPath"
  }
}

switch ($Action) {
  "start" {
    if (-not (Test-Path -LiteralPath $dataDirectory)) {
      New-Item -ItemType Directory -Path $dataDirectory | Out-Null
    }
    $versionFile = Join-Path $dataDirectory "PG_VERSION"
    if (-not (Test-Path -LiteralPath $versionFile)) {
      $contents = @(Get-ChildItem -LiteralPath $dataDirectory -Force)
      if ($contents.Count -gt 0) { throw "Refusing to initialize a non-empty directory: $dataDirectory" }
      & $initDb -D $dataDirectory -U postgres --encoding=UTF8 --locale=C --auth-local=trust --auth-host=trust --no-instructions
      if ($LASTEXITCODE -ne 0) { throw "initdb failed with exit code $LASTEXITCODE" }
    }
    & $pgCtl -D $dataDirectory status *> $null
    if ($LASTEXITCODE -ne 0) {
      & $pgCtl -D $dataDirectory -l (Join-Path $dataDirectory "postgres.log") -o "-h 127.0.0.1 -p $port -c listen_addresses=127.0.0.1" -w start
      if ($LASTEXITCODE -ne 0) { throw "Could not start isolated PostgreSQL on loopback port $port" }
    }
    $databaseExists = & $psql -h 127.0.0.1 -p $port -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$databaseName'"
    if ($LASTEXITCODE -ne 0) { throw "Could not inspect the isolated PostgreSQL cluster" }
    if (-not ($databaseExists -match "1")) {
      & $createDb -h 127.0.0.1 -p $port -U postgres $databaseName
      if ($LASTEXITCODE -ne 0) { throw "Could not create the disposable test database" }
    }
    Write-Output "Isolated PostgreSQL is running on 127.0.0.1:$port; existing QA database contents were preserved."
    Write-Output "DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:$port/$databaseName"
  }
  "status" {
    if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory "PG_VERSION"))) { Write-Output "Isolated QA cluster is not initialized."; exit 0 }
    & $pgCtl -D $dataDirectory status
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & $psql -h 127.0.0.1 -p $port -U postgres -d postgres -tAc "SELECT datname FROM pg_database WHERE datname = '$databaseName'"
  }
  "stop" {
    if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory "PG_VERSION"))) { Write-Output "Isolated QA cluster is not initialized."; exit 0 }
    & $pgCtl -D $dataDirectory -m fast -w stop
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Output "Stopped the isolated QA cluster. Its data directory was preserved at $dataDirectory."
  }
}
