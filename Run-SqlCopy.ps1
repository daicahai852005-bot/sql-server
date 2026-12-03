param(
    [string] $LanIp,
    [ValidateRange(1,65535)][int] $Port = 3100
)

$ErrorActionPreference = 'Stop'

function Test-SqlCopyRunning([int] $Port) {
    $request = [Net.WebRequest]::Create("http://127.0.0.1:$Port/api/staff-sql/tables")
    $request.Proxy = $null
    $request.Timeout = 2000
    $request.ReadWriteTimeout = 2000
    $request.AllowAutoRedirect = $false
    try {
        $response = $request.GetResponse()
        $response.Dispose()
        return $false
    } catch [Net.WebException] {
        $response = $_.Exception.Response
        if ($null -eq $response) { return $false }
        try {
            if ($response.StatusCode -ne [Net.HttpStatusCode]::Unauthorized) { return $false }
            $reader = [IO.StreamReader]::new($response.GetResponseStream())
            try {
                $result = $reader.ReadToEnd() | ConvertFrom-Json
                return $result.error.code -eq 'UNAUTHENTICATED'
            } catch { return $false }
            finally { $reader.Dispose() }
        } finally { $response.Dispose() }
    }
}

if (Test-SqlCopyRunning -Port $Port) {
    Write-Output "Web bản sao đã chạy trên cổng $Port. Bạn có thể mở WinForms và đăng nhập."
    return
}

$privateIpv4 = '^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)'
if (-not $LanIp) {
    $LanIp = [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
        Where-Object { $_.OperationalStatus -eq [Net.NetworkInformation.OperationalStatus]::Up } |
        ForEach-Object { $_.GetIPProperties() } |
        Where-Object { $_.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork } } |
        ForEach-Object { $_.UnicastAddresses } |
        Where-Object { $_.Address.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork -and
            $_.Address.IPAddressToString -match $privateIpv4 } |
        ForEach-Object { $_.Address.IPAddressToString } |
        Select-Object -First 1
}
$parsed = $null
if (-not [Net.IPAddress]::TryParse($LanIp, [ref]$parsed) -or
    $parsed.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or
    $LanIp -notmatch $privateIpv4) {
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
