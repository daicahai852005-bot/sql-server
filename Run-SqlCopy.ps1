
param(
    [string] $LanIp,
    [ValidateRange(1,65535)][int] $Port = 3100
)
$ErrorActionPreference = 'Stop'
if (-not $LanIp) {
    $LanIp = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } |
        ForEach-Object { $_.IPv4Address.IPAddress } |
        Where-Object { $_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)' } |
        Select-Object -First 1
}
$parsed = $null
if (-not [Net.IPAddress]::TryParse($LanIp, [ref]$parsed) -or
    $parsed.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or
    $LanIp -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)') {
    throw 'Hãy truyền -LanIp là địa chỉ IPv4 của máy trong mạng Wi-Fi nội bộ.'
}
$web = Join-Path $PSScriptRoot 'Web'
Push-Location $web
try {
    if (-not (Test-Path -LiteralPath 'node_modules/next/dist/bin/next')) { throw 'Chạy npm.cmd ci trong thư mục Web trước.' }
    $env:HIEN_SQLSERVER = '1'
    $env:NEXT_PUBLIC_APP_URL = "http://$($LanIp):$Port"
    Write-Output ("Web đặt món: " + $env:NEXT_PUBLIC_APP_URL)
    npm.cmd run dev -- --hostname 0.0.0.0 --port $Port
    exit $LASTEXITCODE
} finally { Pop-Location }
