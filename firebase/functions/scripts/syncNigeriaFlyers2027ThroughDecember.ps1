# Sync all 2027 month folders from Google Drive (Jan–Dec) into the repo.
# Requires Viewer share on Drive root for:
#   firebase-adminsdk-fbsvc@bible-study-dashboard-99f2d.iam.gserviceaccount.com
#
# Usage (from firebase/functions):
#   $env:GOOGLE_APPLICATION_CREDENTIALS="..\..\bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json"
#   .\scripts\syncNigeriaFlyers2027ThroughDecember.ps1
#   .\scripts\syncNigeriaFlyers2027ThroughDecember.ps1 -DryRun
#   .\scripts\syncNigeriaFlyers2027ThroughDecember.ps1 -FromMonth 2 -ToMonth 12

param(
  [int] $FromMonth = 1,
  [int] $ToMonth = 12,
  [switch] $DryRun
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location (Join-Path $scriptDir "..")

if (-not $env:GOOGLE_APPLICATION_CREDENTIALS) {
  $default = Join-Path (Resolve-Path "..\..\..").Path "bible-study-dashboard-99f2d-firebase-adminsdk-fbsvc-acf38364bd.json"
  if (Test-Path $default) {
    $env:GOOGLE_APPLICATION_CREDENTIALS = $default
  } else {
    Write-Error "Set GOOGLE_APPLICATION_CREDENTIALS to your Firebase service account JSON."
  }
}

$commit = if ($DryRun) { "" } else { "--commit" }

foreach ($m in $FromMonth..$ToMonth) {
  Write-Host "`n========== 2027 month $m ==========" -ForegroundColor Cyan
  $args = @(
    "scripts/uploadNigeriaProgramFlyersFromDrive.js",
    "--folder=2027",
    "--month=$m",
    "--year=2027"
  )
  if ($commit) { $args += $commit }
  node @args
  if ($LASTEXITCODE -ne 0) {
    Write-Warning "Month $m finished with exit code $LASTEXITCODE (folder empty or not shared?)"
  }
}

Write-Host "`nDone. If not dry-run: bump cache on ddbs-nig.html manifest/programs, commit, and push main." -ForegroundColor Green