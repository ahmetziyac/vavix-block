# Vavix Block - GitHub release publisher
# Creates (or finds) a release for the given tag and uploads the store zip.
# Uses the credential stored by Git Credential Manager (git credential fill);
# the token is never printed or written to disk.
param(
    [string]$Tag = 'v1.0.0',
    [string]$Repo = 'ahmetziyac/vavix-block',
    [string]$Zip = ''
)
$ErrorActionPreference = 'Stop'
if (-not $Zip) { $Zip = "dist\vavix-block-$Tag.zip" }

# ---- stored credential (no prompt expected after a previous push) ----
$fillInput = "protocol=https`nhost=github.com`n`n"
$fill = $fillInput | git credential fill
$token = $null
foreach ($line in ($fill -split "`n")) {
    if ($line -like 'password=*') { $token = $line.Substring('password='.Length) }
}
if (-not $token) { throw 'No stored GitHub credential. Run a git push once first.' }
$headers = @{ Authorization = "Bearer $token"; 'User-Agent' = 'vavix-release-script' }

# ---- find or create the release ----
$rel = $null
try { $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/tags/$Tag" -Headers $headers } catch {}
if (-not $rel) {
    $notes = @"
Vavix Block v$Tag - first public release.

**Install (unpacked):** download the zip below, unzip it, open ``chrome://extensions``, enable Developer mode, click *Load unpacked*, select the folder.

**Highlights**
- 26,287 network rules (uBOL MV3 compilations: EasyList, EasyPrivacy, uBlock Filters, Turkish list, Badware/URLhaus, Annoyances, AdGuard Spyware-URL)
- Anti-anti-adblock: detection scripts redirected to neutral stubs, "AdBlock detected" walls removed in 11+ languages
- Pre-roll video ads skipped at second 0; YouTube ad data pruned, skip buttons auto-clicked, enforcement dialog removed
- Cookie/CMP banners and push-notification prompts closed
- 30-language popup UI (RTL included)
- No data collection, no remote code - all filtering on-device
- License: GPL-3.0
"@
    $payload = @{ tag_name = $Tag; name = "Vavix Block v$Tag"; body = $notes; draft = $false; prerelease = $false } | ConvertTo-Json
    $rel = Invoke-RestMethod -Method Post -Uri "https://api.github.com/repos/$Repo/releases" -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($payload))
}

# ---- replace the zip asset if it already exists ----
$zipName = Split-Path $Zip -Leaf
foreach ($a in $rel.assets) {
    if ($a.name -eq $zipName) {
        Invoke-RestMethod -Method Delete -Uri $a.url -Headers $headers | Out-Null
    }
}
$zipPath = (Resolve-Path $Zip).Path
$uploadUri = "https://uploads.github.com/repos/$Repo/releases/$($rel.id)/assets?name=$zipName"
$asset = Invoke-RestMethod -Method Post -Uri $uploadUri -Headers $headers -ContentType 'application/zip' -InFile $zipPath

Write-Output "Release : $($rel.html_url)"
Write-Output "Asset   : $($asset.browser_download_url)"
Write-Output "Size    : $([math]::Round((Get-Item $zipPath).Length/1MB, 2)) MB"
