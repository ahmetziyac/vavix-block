# Vavix Block - magaza grafikleri uretici (BOM'lu UTF-8)
# 01 hero (site + popup), 03 youtube, tanitim 440x280, genis 1400x560
Add-Type -AssemblyName System.Drawing

$src = 'C:\Users\Jamsh\AppData\Local\Temp\opencode'
$out = 'C:\Users\Jamsh\Desktop\video'
$proj = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force -Path $out | Out-Null

$BG   = [System.Drawing.Color]::FromArgb(10, 12, 16)
$GOLD = [System.Drawing.Color]::FromArgb(245, 184, 61)
$DIM  = [System.Drawing.Color]::FromArgb(138, 147, 166)

function New-Canvas([int]$w, [int]$h) {
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.Clear($BG)
    return @{ bmp = $bmp; g = $g }
}

function Draw-Fit($g, $imgPath, [int]$x, [int]$y, [int]$w, [int]$h) {
    $img = [System.Drawing.Bitmap]::FromFile($imgPath)
    $g.DrawImage($img, $x, $y, $w, $h)
    $img.Dispose()
}

# ---------- 01) HERO: dizipal temiz + popup (1280x800) ----------
$c = New-Canvas 1280 800
Draw-Fit $c.g (Join-Path $src 'vavix-ham-dizipal.png') 0 0 1280 800
$raw = [System.Drawing.Bitmap]::FromFile((Join-Path $src 'vavix-raw-popup.png'))
$crop = New-Object System.Drawing.Bitmap(376, 383)
$cg = [System.Drawing.Graphics]::FromImage($crop)
$cg.DrawImage($raw, (New-Object System.Drawing.Rectangle(0, 0, 376, 383)), (New-Object System.Drawing.Rectangle(0, 0, 376, 383)), [System.Drawing.GraphicsUnit]::Pixel)
$cg.Dispose(); $raw.Dispose()
$px = 1280 - 376 - 40; $py = 800 - 383 - 40
$shadow = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(150, 0, 0, 0))
$c.g.FillRectangle($shadow, ($px + 8), ($py + 10), 376, 383)
$shadow.Dispose()
$c.g.DrawImage($crop, $px, $py, 376, 383)
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(140, 245, 184, 61), 1.6)
$c.g.DrawRectangle($pen, ($px - 1), ($py - 1), 378, 385)
$pen.Dispose()
$crop.Dispose()
$font1 = New-Object System.Drawing.Font('Segoe UI', 20, [System.Drawing.FontStyle]::Bold)
$c.g.DrawString('Reklamlar gitti - duvar kalkti.', $font1, (New-Object System.Drawing.SolidBrush($GOLD)), 46, 748)
$font1.Dispose()
$p = Join-Path $out '01-vitrin-dizipal-1280x800.png'
$c.bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png); $c.g.Dispose(); $c.bmp.Dispose()
Write-Output "OK 01-vitrin"

# ---------- 02) POPUP VITRIN (1280x800) - hazir cekim kopyasi ----------
Copy-Item (Join-Path $src 'vavix-02-popup-vitrin.png') (Join-Path $out '02-popup-arayuz-1280x800.png') -Force
Write-Output "OK 02-popup"

# ---------- 03) YOUTUBE temiz (1280x800) ----------
$c = New-Canvas 1280 800
Draw-Fit $c.g (Join-Path $src 'vavix-ham-youtube.png') 0 0 1280 800
$font1 = New-Object System.Drawing.Font('Segoe UI', 20, [System.Drawing.FontStyle]::Bold)
$c.g.DrawString('Video reklamlari sayim beklemeden atlar.', $font1, (New-Object System.Drawing.SolidBrush($GOLD)), 46, 748)
$font1.Dispose()
$p = Join-Path $out '03-youtube-temiz-1280x800.png'
$c.bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png); $c.g.Dispose(); $c.bmp.Dispose()
Write-Output "OK 03-youtube"

# ---------- tanitim 440x280 ----------
$c = New-Canvas 440 280
$logo = [System.Drawing.Bitmap]::FromFile((Join-Path $proj 'icons\logo256.png'))
$c.g.DrawImage($logo, 26, 26, 228, 228)
$logo.Dispose()
$f1 = New-Object System.Drawing.Font('Segoe UI', 30, [System.Drawing.FontStyle]::Bold)
$c.g.DrawString('Vavix Block', $f1, (New-Object System.Drawing.SolidBrush($GOLD)), 272, 96)
$f1.Dispose()
$f2 = New-Object System.Drawing.Font('Segoe UI', 14)
$c.g.DrawString('Anti Anti-AdBlock', $f2, (New-Object System.Drawing.SolidBrush($DIM)), 273, 140)
$c.g.DrawString('Reklam / Izleyici / Cerez', $f2, (New-Object System.Drawing.SolidBrush($DIM)), 273, 164)
$f2.Dispose()
$p = Join-Path $out 'tanitim-440x280.png'
$c.bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png); $c.g.Dispose(); $c.bmp.Dispose()
Write-Output "OK tanitim-440x280"

# ---------- genis banner 1400x560 ----------
$c = New-Canvas 1400 560
$logo = [System.Drawing.Bitmap]::FromFile((Join-Path $proj 'icons\logo256.png'))
$c.g.DrawImage($logo, 80, 88, 384, 384)
$logo.Dispose()
$f1 = New-Object System.Drawing.Font('Segoe UI', 58, [System.Drawing.FontStyle]::Bold)
$c.g.DrawString('Vavix Block', $f1, (New-Object System.Drawing.SolidBrush($GOLD)), 520, 140)
$f1.Dispose()
$f2 = New-Object System.Drawing.Font('Segoe UI', 26)
$c.g.DrawString('Anti Anti-AdBlock', $f2, (New-Object System.Drawing.SolidBrush($DIM)), 523, 216)
$f2.Dispose()
$f3 = New-Object System.Drawing.Font('Segoe UI', 19)
$c.g.DrawString('Reklam / Izleyici / Cerez banner / Tespit duvarlari', $f3, (New-Object System.Drawing.SolidBrush($DIM)), 523, 276)
$c.g.DrawString('26.000+ kural  -  30 dil  -  veri toplamaz', $f3, (New-Object System.Drawing.SolidBrush($GOLD)), 523, 308)
$f3.Dispose()
$p = Join-Path $out 'genis-banner-1400x560.png'
$c.bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png); $c.g.Dispose(); $c.bmp.Dispose()
Write-Output "OK genis-1400x560"

# ---------- ikon + rehber ----------
Copy-Item (Join-Path $proj 'icons\icon128.png') (Join-Path $out 'magaza-ikon-128x128.png') -Force
Copy-Item (Join-Path $proj 'YAYINLAMA.md') (Join-Path $out 'YAYINLAMA.md') -Force
Write-Output "OK ikon + rehber"

# ---------- olcu dogrulama ----------
Write-Output '--- olculer ---'
Get-ChildItem $out -Filter *.png | ForEach-Object {
    $img = [System.Drawing.Image]::FromFile($_.FullName)
    Write-Output ("{0}  {1}x{2}  {3:N0} KB" -f $_.Name, $img.Width, $img.Height, ($_.Length / 1KB))
    $img.Dispose()
}