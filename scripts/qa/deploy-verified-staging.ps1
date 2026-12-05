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
  $check = @($result.check_runs | Where-Object { $_.name -eq 'release-input-integrity' -and $_.app.slug -eq 'github-actions' -and $_.status -eq 'completed' -and $_.conclusion -eq 'success' })
  if ($check.Count -eq 0) { throw 'Falta la verificación exitosa de este commit en GitHub.' }
  & node (Join-Path $PSScriptRoot 'prepare-staging.mjs') $Package
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar el paquete verificado.' }
  & railway up $Package --path-as-root --project 'd498d1ec-0c4f-4913-8408-3dceb2d658ae' --environment staging --service ggcopilot-live-isolated
  if ($LASTEXITCODE -ne 0) { throw 'El pase a pruebas falló.' }
} finally { Pop-Location }
