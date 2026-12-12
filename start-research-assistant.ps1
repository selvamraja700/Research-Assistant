$ErrorActionPreference = "Stop"

$backendDir = Join-Path $PSScriptRoot "BackEnd\spring-boot-api"
$backendPort = 7689
$frontendPort = 5175

function Test-PortOpen {
    param([int]$Port)
    foreach ($addr in @("127.0.0.1", "::1")) {
        $client = $null
        try {
            $family = if ($addr -eq "::1") { [System.Net.Sockets.AddressFamily]::InterNetworkV6 } else { [System.Net.Sockets.AddressFamily]::InterNetwork }
            $client = New-Object System.Net.Sockets.TcpClient($family)
            $async = $client.BeginConnect([System.Net.IPAddress]::Parse($addr), $Port, $null, $null)
            if ($async.AsyncWaitHandle.WaitOne(300)) {
                $client.EndConnect($async)
                return $true
            }
        } catch {
        } finally {
            if ($client) { $client.Dispose() }
        }
    }
    return $false
}

function Wait-ForPort {
    param(
        [int]$Port,
        [System.Diagnostics.Process]$Process,
        [string]$Label,
        [int]$TimeoutSeconds = 60
    )
    for ($i = 0; $i -lt $TimeoutSeconds; $i++) {
        if ($Process -and $Process.HasExited) {
            throw "$Label exited unexpectedly with code $($Process.ExitCode)."
        }
        if (Test-PortOpen -Port $Port) {
            return
        }
        Start-Sleep -Seconds 1
    }
    throw "Timed out waiting for $Label on port $Port."
}

if (Test-PortOpen -Port $backendPort) {
    Write-Host "Research Assistant BackEnd is already running on http://localhost:$backendPort" -ForegroundColor Green
} else {
    Write-Host "Starting Research Assistant BackEnd on port $backendPort..." -ForegroundColor Cyan
    $backendProc = Start-Process -FilePath "cmd.exe" `
        -ArgumentList "/c", "`"$backendDir\mvnw.cmd`" spring-boot:run" `
        -WorkingDirectory $backendDir `
        -PassThru
    Wait-ForPort -Port $backendPort -Process $backendProc -Label "BackEnd" -TimeoutSeconds 60
    Write-Host "BackEnd ready at http://localhost:$backendPort" -ForegroundColor Green
}

if (Test-PortOpen -Port $frontendPort) {
    Write-Host "Research Assistant FrontEnd is already running on http://localhost:$frontendPort" -ForegroundColor Green
} else {
    Write-Host "Starting Research Assistant FrontEnd on port $frontendPort..." -ForegroundColor Cyan
    $frontendScript = Join-Path $PSScriptRoot "serve-frontend.cjs"
    $frontendProc = Start-Process -FilePath "node" `
        -ArgumentList "`"$frontendScript`"" `
        -WorkingDirectory $PSScriptRoot `
        -PassThru
    Wait-ForPort -Port $frontendPort -Process $frontendProc -Label "FrontEnd" -TimeoutSeconds 20
    Write-Host "FrontEnd ready at http://localhost:$frontendPort" -ForegroundColor Green
}

$chromeCandidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$chromeExe = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

$appUrl = "http://localhost:$frontendPort"
if ($chromeExe) {
    Write-Host "Opening Google Chrome at $appUrl..." -ForegroundColor Cyan
    Start-Process -FilePath $chromeExe -ArgumentList $appUrl
} else {
    Write-Warning "Google Chrome executable not found in standard locations. Opening default browser."
    Start-Process $appUrl
}
