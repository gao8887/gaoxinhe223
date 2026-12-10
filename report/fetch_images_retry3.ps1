# Third retry: require the file title to contain a relevant keyword, so unrelated photos are skipped
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$out = "C:\gao333\frontend\images\raw"
$ua = "GaoXinhe-CourseProject/1.0 (https://gitee.com/gaoxinhe0628/gao223; 2229295363@qq.com)"
$h = @{ "User-Agent" = $ua }

$jobs = @(
  @{ key = "img-cup";      q = "vacuum flask";  allow = "bottle|flask|thermos|cup" },
  @{ key = "img-seat";     q = "seat cushion";  allow = "cushion|seat|pillow" },
  @{ key = "img-facewash"; q = "shampoo bottle"; allow = "shampoo|bottle|lotion|cream" },
  @{ key = "img-shampoo";  q = "shampoo";       allow = "shampoo|bottle" }
)

foreach ($j in $jobs) {
  $done = $false
  $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
         [uri]::EscapeDataString($j.q) + "&gsrnamespace=6&gsrlimit=20&prop=imageinfo&iiprop=url|size&iiurlwidth=700&format=json"
  try {
    $r = Invoke-RestMethod -Uri $api -Headers $h -TimeoutSec 30
    $pages = $r.query.pages.PSObject.Properties.Value
    foreach ($p in $pages) {
      if ($done) { break }
      if (-not $p.imageinfo) { continue }
      if ($p.title -notmatch $j.allow) { continue }
      if ($p.title -match '\.(pdf|svg|djvu|tif)$') { continue }
      $info = $p.imageinfo[0]
      if (-not $info.thumburl) { continue }
      if ($info.width -and [int]$info.width -lt 500) { continue }
      $dest = Join-Path $out ($j.key + ".jpg")
      try { Invoke-WebRequest -Uri $info.thumburl -Headers $h -OutFile $dest -TimeoutSec 40 } catch { continue }
      if ((Get-Item $dest).Length -lt 15000) { continue }
      Write-Output ("RE3 {0,-14} {1,7} KB  {2}" -f $j.key, [math]::Round((Get-Item $dest).Length / 1KB), $p.title)
      $done = $true
    }
  } catch { }
  if (-not $done) { Write-Output ("MISS " + $j.key) }
  Start-Sleep -Milliseconds 300
}
