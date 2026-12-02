# Vavix Block - icon generator (System.Drawing)
# Kaynak: tools/logo_src.png -> daire kirmik "madalyon" ikonlar (tuy ucu yumusatmali)
Add-Type -AssemblyName System.Drawing

$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $PSScriptRoot 'logo_src.png'
$icons = Join-Path $root 'icons'
New-Item -ItemType Directory -Force -Path $icons | Out-Null

foreach ($sz in 16, 48, 128, 256) {
    $img = [System.Drawing.Bitmap]::FromFile($src)
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($img, 0, 0, $sz, $sz)
    $g.Dispose()
    $img.Dispose()

    # daire alpha maskesi: merkezden radyal mesafeye gore 1px tuy ucu yumusatma
    $r = $sz / 2.0
    $feather = [single](2.2 / $sz)
    $rect = New-Object System.Drawing.Rectangle(0, 0, $sz, $sz)
    $data = $bmp.LockBits($rect, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $row = $data.Stride
    for ($y = 0; $y -lt $sz; $y++) {
        for ($x = 0; $x -lt $sz; $x++) {
            $dx = ($x + 0.5) / $r - 1.0
            $dy = ($y + 0.5) / $r - 1.0
            $dist = [Math]::Sqrt($dx * $dx + $dy * $dy)
            $alpha = 0
            if ($dist -le 1.0 - $feather) { $alpha = 255 }
            elseif ($dist -lt 1.0) { $alpha = [int](255 * (1.0 - $dist) / $feather) }
            if ($alpha -lt 255) {
                $off = $y * $row + $x * 4
                $cur = [System.Runtime.InteropServices.Marshal]::ReadByte($data.Scan0, $off + 3)
                $new = [int]($cur * $alpha / 255)
                [System.Runtime.InteropServices.Marshal]::WriteByte($data.Scan0, $off + 3, [byte]$new)
            }
        }
    }
    $bmp.UnlockBits($data)

    $out = if ($sz -eq 256) { Join-Path $icons 'logo256.png' } else { Join-Path $icons ("icon{0}.png" -f $sz) }
    $bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "OK $out"
}
