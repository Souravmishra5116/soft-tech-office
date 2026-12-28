$ErrorActionPreference = 'SilentlyContinue'
$appDir = Split-Path -Parent $PSScriptRoot
$port = 3001
$url = "http://localhost:$port"
$healthUrl = "http://127.0.0.1:$port/api/health"
$pidFile = Join-Path $PSScriptRoot "server.pid"
$logFile = Join-Path $PSScriptRoot "server.log"
$errFile = Join-Path $PSScriptRoot "server.err.log"

function Test-ServerReady {
  try {
    $res = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
    return ($res.StatusCode -ge 200 -and $res.StatusCode -lt 400)
  } catch {
    return $false
  }
}

# Start production Node server only if not already running on port 3001
if (-not (Test-ServerReady)) {
  $nodePath = (Get-Command node -ErrorAction SilentlyContinue).Source
  if (-not $nodePath) {
    $nodePath = "C:\Program Files\nodejs\node.exe"
  }

  $serverEntry = Join-Path $appDir "server\src\index.js"
  if (-not (Test-Path (Join-Path $appDir "client\dist\index.html"))) {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
      "Soft-Tech production build not found. Run 'npm run build' in $appDir first.",
      "Soft-Tech Office",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Warning
    ) | Out-Null
    exit 1
  }

  $proc = Start-Process -FilePath $nodePath `
    -ArgumentList @("`"$serverEntry`"") `
    -WorkingDirectory (Join-Path $appDir "server") `
    -WindowStyle Hidden `
    -RedirectStandardOutput $logFile `
    -RedirectStandardError $errFile `
    -PassThru

  if ($proc) {
    Set-Content -Path $pidFile -Value $proc.Id -Encoding ascii
  }

  $deadline = (Get-Date).AddSeconds(20)
  while ((Get-Date) -lt $deadline) {
    if (Test-ServerReady) { break }
    Start-Sleep -Milliseconds 300
  }

  if (-not (Test-ServerReady)) {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show(
      "Soft-Tech Office server could not start on $url. Check $errFile for details.",
      "Soft-Tech Office",
      [System.Windows.Forms.MessageBoxButtons]::OK,
      [System.Windows.Forms.MessageBoxIcon]::Error
    ) | Out-Null
    exit 1
  }
}

# Launch in standalone chromeless App Mode using Chrome (preferred) or Edge
$browserCandidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
)

$browser = $browserCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($browser) {
  $profileDir = Join-Path $env:LOCALAPPDATA "SoftTechOfficeDesktopApp"
  New-Item -ItemType Directory -Path $profileDir -Force | Out-Null
  Start-Process -FilePath $browser -ArgumentList @(
    "--app=$url",
    "--user-data-dir=`"$profileDir`"",
    "--window-size=1420,900",
    "--no-first-run",
    "--no-default-browser-check"
  )
} else {
  Start-Process $url
}
