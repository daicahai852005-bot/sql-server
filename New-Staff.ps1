param([Parameter(Mandatory=$true)][string] $Email)

$ErrorActionPreference = 'Stop'
$Email = $Email.Trim()
if ($Email.Length -gt 254 -or $Email -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$') {
    throw 'Vui lòng nhập địa chỉ email hợp lệ.'
}

$prompt = 'Nhập mật khẩu của tài khoản nhân viên (12–128 ký tự)'
do {
    $secret = Read-Host $prompt -AsSecureString
    if ($secret.Length -ge 12 -and $secret.Length -le 128) { break }
    $secret.Dispose()
    Write-Warning 'Mật khẩu cần có từ 12 đến 128 ký tự. Hãy nhập lại.'
} while ($true)

$previousPassword = $env:HIEN_SQL_STAFF_PASSWORD
try {
    Push-Location (Join-Path $PSScriptRoot 'Web')
    try {
        $env:HIEN_SQL_STAFF_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
        node .\sqlserver\create-staff.mjs $Email
        exit $LASTEXITCODE
    } finally { Pop-Location }
} finally {
    $env:HIEN_SQL_STAFF_PASSWORD = $previousPassword
    $secret.Dispose()
}
