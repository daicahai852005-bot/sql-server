
param([Parameter(Mandatory=$true)][string] $Email)
$ErrorActionPreference = 'Stop'
$secret = Read-Host 'Nhập mật khẩu của tài khoản SQL Server (ít nhất 12 ký tự)' -AsSecureString
Push-Location (Join-Path $PSScriptRoot 'Web')
try {
    $env:HIEN_SQL_STAFF_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
    node .\sqlserver\create-staff.mjs $Email
    exit $LASTEXITCODE
} finally {
    Remove-Item Env:\HIEN_SQL_STAFF_PASSWORD -ErrorAction SilentlyContinue
    $secret.Dispose()
    Pop-Location
}
