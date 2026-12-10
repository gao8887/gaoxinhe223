# Retry weak matches with better queries; skip PDFs/SVGs and tiny files
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$out = "C:\gao333\frontend\images\raw"
$ua = "GaoXinhe-CourseProject/1.0 (https://gitee.com/gaoxinhe0628/gao223; 2229295363@qq.com)"
$h = @{ "User-Agent" = $ua }

$retry = [ordered]@{
  "img-monitor"     = @("LCD monitor", "computer display screen")
  "img-cushion"     = @("throw pillow", "sofa cushion")
  "img-oatmeal"     = @("oatmeal bowl", "porridge bowl")
  "img-picturebook" = @("children's book cover", "picture book illustration")
  "img-headphone"   = @("over-ear headphones", "headphone studio")
  "img-purifier"    = @("water filter pitcher", "water filter tap")
  "img-facewash"    = @("cosmetic tube", "cleanser bottle")
  "img-hook"        = @("coat hook", "wall mounted hooks")
}

foreach ($key in $retry.Keys) {
  $done = $false
  foreach ($q in $retry[$key]) {
    if ($done) { break }
    $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
           [uri]::EscapeDataString($q) + "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url|size&iiurlwidth=700&format=json"
    try {
      $r = Invoke-RestMethod -Uri $api -Headers $h -TimeoutSec 30
      $pages = $r.query.pages.PSObject.Properties.Value
      foreach ($p in $pages) {
        if (-not $p.imageinfo) { continue }
        $info = $p.imageinfo[0]
        if (-not $info.thumburl) { continue }
        if ($p.title -match '\.(pdf|svg|djvu|tif)$') { continue }
        $w = 0
        if ($info.width) { $w = [int]$info.width }
        if ($w -lt 400) { continue }
        $dest = Join-Path $out ($key + ".jpg")
        try {
          Invoke-WebRequest -Uri $info.thumburl -Headers $h -OutFile $dest -TimeoutSec 40
        } catch { continue }
        $sz = (Get-Item $dest).Length
        if ($sz -lt 15000) { continue }
        Write-Output ("RE  {0,-16} {1,7} KB  {2}" -f $key, [math]::Round($sz / 1KB), $p.title)
        $done = $true
        break
      }
    } catch { }
    Start-Sleep -Milliseconds 250
  }
  if (-not $done) { Write-Output ("MISS " + $key) }
}
