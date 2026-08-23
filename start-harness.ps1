$port = 3080
$repo = $PSScriptRoot
$demoHome = Join-Path $repo '.dsh-demo'
$profile = 'genui-demo'
$env:DSH_HOME = $demoHome

# Keep the demonstration profile isolated from the user's normal DSH profile.
# Older local demo folders may predate immutable profile identities, so create
# a fresh, launcher-compatible manifest when this demo profile is first used.
$profileDir = Join-Path $demoHome "profiles\$profile"
$manifestPath = Join-Path $profileDir 'package.json'
if (-not (Test-Path -LiteralPath $manifestPath)) {
    New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
    $manifest = @{
        name = "dsh-profile-$profile"
        private = $true
        dependencies = @{}
        dsh = @{
            profile = @{
                id = "profile_$([guid]::NewGuid().ToString('N'))"
                bundles = @('@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app')
            }
        }
    } | ConvertTo-Json -Depth 5
    Set-Content -LiteralPath $manifestPath -Value $manifest -Encoding UTF8
    Set-Content -LiteralPath (Join-Path $profileDir 'cordis.patch.yml') -Value '[]' -Encoding UTF8
}

$running = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue

if (-not $running) {
    Start-Process `
        -FilePath "C:\Program Files\nodejs\pnpm.cmd" `
        -ArgumentList "dsh", "--profile", $profile, "--patch", "generative-ui/web-demo.patch.yml" `
        -WorkingDirectory $repo `
        -WindowStyle Hidden

    Start-Sleep -Seconds 3
}

Start-Process "msedge.exe" -ArgumentList "--app=http://127.0.0.1:3080"
