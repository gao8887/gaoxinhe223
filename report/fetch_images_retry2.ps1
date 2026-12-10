# Second retry for poorly matched images + build a contact sheet for review
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$out = "C:\gao333\frontend\images\raw"
$ua = "GaoXinhe-CourseProject/1.0 (https://gitee.com/gaoxinhe0628/gao223; 2229295363@qq.com)"
$h = @{ "User-Agent" = $ua }

$retry = [ordered]@{
  "img-monitor"   = @("computer monitor on desk", "desktop monitor screen")
  "img-cup"       = @("vacuum flask", "thermos bottle")
  "img-cushion"   = @("decorative pillow sofa", "cushion pillow")
  "img-seat"      = @("chair cushion", "seat pad")
  "img-facewash"  = @("lotion bottle", "cosmetic bottle white")
  "img-shampoo"   = @("shampoo bottles set", "shampoo bottle white")
}

foreach ($key in $retry.Keys) {
  $done = $false
  foreach ($q in $retry[$key]) {
    if ($done) { break }
    $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
           [uri]::EscapeDataString($q) + "&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|size&iiurlwidth=700&format=json"
    try {
      $r = Invoke-RestMethod -Uri $api -Headers $h -TimeoutSec 30
      $pages = $r.query.pages.PSObject.Properties.Value
      foreach ($p in $pages) {
        if (-not $p.imageinfo) { continue }
        $info = $p.imageinfo[0]
        if (-not $info.thumburl) { continue }
        if ($p.title -match '\.(pdf|svg|djvu|tif)$') { continue }
        if ($info.width -and [int]$info.width -lt 500) { continue }
        $dest = Join-Path $out ($key + ".jpg")
        try { Invoke-WebRequest -Uri $info.thumburl -Headers $h -OutFile $dest -TimeoutSec 40 } catch { continue }
        if ((Get-Item $dest).Length -lt 15000) { continue }
        Write-Output ("RE2 {0,-14} {1,7} KB  {2}" -f $key, [math]::Round((Get-Item $dest).Length / 1KB), $p.title)
        $done = $true
        break
      }
    } catch { }
    Start-Sleep -Milliseconds 250
  }
  if (-not $done) { Write-Output ("MISS " + $key) }
}
