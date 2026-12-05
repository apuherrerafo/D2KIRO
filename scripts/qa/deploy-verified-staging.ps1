param([Parameter(Mandatory = $true)][string]$Package)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
Push-Location $repo
try {
  if (git status --porcelain) { throw 'El árbol tiene cambios sin confirmar; prepara una versión revisada antes de pasar.' }
  $revision = (git rev-parse HEAD).Trim()
  $releaseRevision = (gh api 'repos/apuherrerafo/D2KIRO/branches/release%2Fmvp-beta' --jq '.commit.sha').Trim()
  if ($LASTEXITCODE -ne 0 -or $releaseRevision -ne $revision) { throw 'El commit no coincide con la rama de pruebas protegida.' }
  $result = gh api "repos/apuherrerafo/D2KIRO/commits/$revision/check-runs?per_page=100" | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar GitHub.' }
  $required = @('release-input-integrity', 'test (engine)', 'test (web)', 'test (root)', 'verify-simplicity', 'intelligence-ci (eval --enforce)', 'r1-certification (verify:r1)')
  foreach ($name in $required) {
    $last = @($result.check_runs | Where-Object { $_.name -eq $name -and $_.app.slug -eq 'github-actions' } | Sort-Object { [long]$_.id } -Descending | Select-Object -First 1)
    if ($last.Count -ne 1 -or $last[0].status -ne 'completed' -or $last[0].conclusion -ne 'success') { throw "Falta una verificación vigente y exitosa: $name" }
  }
  $check = @($result.check_runs | Where-Object { $_.name -eq 'release-input-integrity' -and $_.app.slug -eq 'github-actions' } | Sort-Object { [long]$_.id } -Descending | Select-Object -First 1)
  $url = [string]$check[0].details_url
  if ($url -notmatch '^https://github\.com/apuherrerafo/D2KIRO/actions/runs/([0-9]+)/job/[0-9]+$') { throw 'La verificación no identifica una ejecución confiable.' }
  $runId = $Matches[1]
  $download = Join-Path ([IO.Path]::GetTempPath()) ("gg-stage-artifact-" + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $download | Out-Null
  & gh run download $runId --repo apuherrerafo/D2KIRO --name ggcopilot-staging --dir $download
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo descargar el paquete comprobado por GitHub.' }
  $archive = Join-Path $download 'ggcopilot-staging.tar'
  $expected = (Get-Content -LiteralPath (Join-Path $download 'ggcopilot-staging.sha256') -Raw).Trim()
  if ($expected -notmatch '^([a-f0-9]{64})  ggcopilot-staging\.tar$') { throw 'Archivo de integridad inválido.' }
  if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $Matches[1]) { throw 'El paquete descargado no coincide con GitHub.' }
  if (Test-Path -LiteralPath $Package) { throw 'La carpeta de destino ya existe; no se sobrescribirá.' }
  New-Item -ItemType Directory -Path $Package | Out-Null
  & tar -xf $archive -C $Package
  if ($LASTEXITCODE -ne 0 -or (Get-Content -LiteralPath (Join-Path $Package 'RELEASE_COMMIT') -Raw).Trim() -ne $revision) { throw 'El paquete no corresponde al commit verificado.' }
  & railway up $Package --path-as-root --project 'd498d1ec-0c4f-4913-8408-3dceb2d658ae' --environment staging --service ggcopilot-live-isolated
  if ($LASTEXITCODE -ne 0) { throw 'El pase a pruebas falló.' }
} finally { Pop-Location }
