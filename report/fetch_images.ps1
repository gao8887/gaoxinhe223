# Fetch product-like photos from Wikimedia Commons into frontend/images/raw (local copies, no runtime CDN)
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$out = "C:\gao333\frontend\images\raw"
New-Item -ItemType Directory -Force -Path $out | Out-Null

$ua = "GaoXinhe-CourseProject/1.0 (https://gitee.com/gaoxinhe0628/gao223; 2229295363@qq.com)"
$h = @{ "User-Agent" = $ua }

$map = [ordered]@{
  "img-monitor"     = "computer monitor"
  "img-box"         = "plastic storage box"
  "img-cup"         = "stainless steel water bottle"
  "img-gold"        = "gold bar"
  "img-cushion"     = "lumbar support cushion"
  "img-slipper"     = "slippers"
  "img-oatmeal"     = "oatmeal cereal"
  "img-dogbed"      = "dog bed"
  "img-fish"        = "dried fish snack"
  "img-seat"        = "seat cushion chair"
  "img-tissue"      = "tissue paper box"
  "img-caster"      = "caster wheel"
  "img-hook"        = "wall hook"
  "img-copybook"    = "handwriting practice book"
  "img-picturebook" = "children picture book"
  "img-protein"     = "protein powder"
  "img-carpet"      = "carpet rug"
  "img-underwear"   = "boxer shorts"
  "img-headphone"   = "headphones"
  "img-gpu"         = "graphics card"
  "img-purifier"    = "water purifier"
  "img-game"        = "video game controller"
  "img-sneaker"     = "white sneakers"
  "img-shampoo"     = "shampoo bottle"
  "img-chips"       = "potato chips"
  "img-neck"        = "neck warmer"
  "img-facewash"    = "face wash"
  "img-stationery"  = "stationery"
  "img-tableware"   = "tableware"
  "img-cookware"    = "cookware pot"
  "img-kettle"      = "electric kettle"
  "img-detergent"   = "laundry detergent"
  "img-flowers"     = "potted flowers"
  "img-agriculture" = "farm agriculture"
  "img-books"       = "books"
  "img-gift"        = "gift box"
  "img-pet"         = "pet supplies"
  "img-cleaning"    = "cleaning supplies"
  "img-avatar1"     = "portrait woman"
  "img-avatar2"     = "portrait man"
  "img-avatar3"     = "portrait person"
  "img-avatar4"     = "cat portrait"
}

$ok = 0
$fail = @()
foreach ($key in $map.Keys) {
  $q = $map[$key]
  $api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=" +
         [uri]::EscapeDataString($q) + "&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|size&iiurlwidth=700&format=json"
  try {
    $r = Invoke-RestMethod -Uri $api -Headers $h -TimeoutSec 30
    $pages = $r.query.pages.PSObject.Properties.Value
    $picked = $null
    foreach ($p in $pages) {
      if ($p.imageinfo -and $p.imageinfo[0].thumburl) { $picked = $p; break }
    }
    if (-not $picked) { $fail += ($key + "(empty)"); continue }
    $url = $picked.imageinfo[0].thumburl
    $dest = Join-Path $out ($key + ".jpg")
    Invoke-WebRequest -Uri $url -Headers $h -OutFile $dest -TimeoutSec 40
    $sz = (Get-Item $dest).Length
    if ($sz -lt 4000) { $fail += ($key + "(small)"); continue }
    $ok++
    Write-Output ("OK  {0,-16} {1,7} KB  {2}" -f $key, [math]::Round($sz / 1KB), $picked.title)
  } catch {
    $fail += ($key + "(err)")
  }
  Start-Sleep -Milliseconds 250
}
Write-Output ("`ndone: " + $ok + " / " + $map.Count)
if ($fail.Count -gt 0) { Write-Output ("failed: " + ($fail -join ", ")) }
