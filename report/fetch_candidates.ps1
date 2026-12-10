# 抓取 4 个商品的候选图（每项 3 张），供人工挑选
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$root = "C:\gao333\frontend\images\cand"
New-Item -ItemType Directory -Force -Path $root | Out-Null
$ua = "GaoXinhe-CourseProject/1.0 (https://gitee.com/gaoxinhe0628/gao223; 2229295363@qq.com)"
$h = @{ "User-Agent" = $ua }

$jobs = @(
  @{ key = "hook";       queries = @("suction cup hook", "adhesive wall hook", "hooks hanging keys wall"); allow = "hook|hanger|suction|adhesive" },
  @{ key = "copybook";   queries = @("calligraphy practice sheet", "chinese calligraphy paper", "handwriting practice sheet"); allow = "calligraph|handwrit|practice|paper" },
  @{ key = "picturebook";queries = @("children's picture book", "illustrated children's book", "storybook children"); allow = "book|story|illustrat" },
  @{ key = "protein";    queries = @("whey protein", "protein powder container", "supplement tub"); allow = "protein|supplement|whey|powder" }
)

foreach ($j in $jobs) {
  $n = 0
  foreach ($q in $j.queries) {
    if ($n -ge 3) { break }
    $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
           [uri]::EscapeDataString($q) + "&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url|size&iiurlwidth=700&format=json"
    try {
      $r = Invoke-RestMethod -Uri $api -Headers $h -TimeoutSec 30
      foreach ($p in $r.query.pages.PSObject.Properties.Value) {
        if ($n -ge 3) { break }
        if (-not $p.imageinfo -or -not $p.imageinfo[0].thumburl) { continue }
        if ($p.title -notmatch $j.allow) { continue }
        if ($p.title -match '\.(pdf|svg|djvu|tif)$') { continue }
        if ($p.imageinfo[0].width -and [int]$p.imageinfo[0].width -lt 500) { continue }
        $dest = Join-Path $root ("{0}-{1}.jpg" -f $j.key, $n)
        try { Invoke-WebRequest -Uri $p.imageinfo[0].thumburl -Headers $h -OutFile $dest -TimeoutSec 40 } catch { continue }
        if ((Get-Item $dest).Length -lt 12000) { continue }
        Write-Output ("{0}-{1}  {2,6} KB  {3}" -f $j.key, $n, [math]::Round((Get-Item $dest).Length / 1KB), $p.title)
        $n++
      }
    } catch { }
    Start-Sleep -Milliseconds 250
  }
  if ($n -eq 0) { Write-Output ("MISS " + $j.key) }
}
