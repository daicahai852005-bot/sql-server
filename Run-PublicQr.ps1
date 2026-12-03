param(
    [ValidateRange(1024,65535)][int] $Port = 3100,
    [ValidateRange(1024,65535)][int] $GatewayPort = 3110,
    [string] $PublicOrigin,
    [string] $Cloudflared,
    [switch] $SkipBuild
)

$ErrorActionPreference = 'Stop'
$web = Join-Path $PSScriptRoot 'Web'
Push-Location $web
try {
    if (-not (Test-Path -LiteralPath 'node_modules/next/dist/bin/next')) {
        throw 'Chạy npm.cmd ci trong thư mục Web trước.'
    }
    $env:HIEN_SQLSERVER = '1'
    if (-not $SkipBuild) {
        npm.cmd run build
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }

    $launchArgs = @('sqlserver/run-public-qr.mjs', '--port', "$Port", '--gateway-port', "$GatewayPort")
    if ($PublicOrigin) { $launchArgs += @('--origin', $PublicOrigin) }
    if ($Cloudflared) { $launchArgs += @('--cloudflared', $Cloudflared) }
    node @launchArgs
    exit $LASTEXITCODE
} finally { Pop-Location }
