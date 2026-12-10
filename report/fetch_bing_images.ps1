# Download product photos via Bing image search (queries come from queries.json to avoid encoding issues)
# Author: gaoxinhe | 24001010223 | 2026-12-08
$ErrorActionPreference = "Continue"
$out = "C:\gao333\frontend\images\raw"
New-Item -ItemType Directory -Force -Path $out | Out-Null
$ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36"
$h = @{ "User-Agent" = $ua; "Accept-Language" = "zh-CN,zh;q=0.9"; "Referer" = "https://www.bing.com/" }
$jobs = Get-Content -LiteralPath "C:\gao333\report\queries.json" -Raw -Encoding UTF8 | ConvertFrom-Json

foreach ($j in $jobs) {
  $api = "https://www.bing.com/images/async?q=" + [uri]::EscapeDataString($j.q) + "&first=0&count=30&mkt=zh-CN&mmasync=1"
  try {
    $page = Invoke-WebRequest -Uri $api -Headers $h -UseBasicParsing -TimeoutSec 25
  } catch {
    Write-Output ("PAGE-FAIL " + $j.key)
    continue
  }

  $urls = @()
  foreach ($m in [regex]::Matches($page.Content, 'murl&quot;:&quot;(https?://[^&]+)&quot;')) {
    foreach ($u in ($m.Groups[1].Value -split ',')) {
      if ($u -match '^https?://' -and $u -notmatch '\.(gif|svg)$') { $urls += $u }
    }
  }
  $urls = $urls | Select-Object -Unique
  Write-Output ("{0}: candidates {1}" -f $j.key, $urls.Count)

  $saved = $false
  foreach ($u in $urls) {
    if ($saved) { break }
    $dest = Join-Path $out ($j.key + ".jpg")
    try { Invoke-WebRequest -Uri $u -Headers $h -OutFile $dest -TimeoutSec 25 } catch { continue }
    if (-not (Test-Path $dest)) { continue }
    $sz = (Get-Item $dest).Length
    if ($sz -lt 15000 -or $sz -gt 3000000) { continue }
    try {
      Add-Type -AssemblyName System.Drawing -ErrorAction SilentlyContinue
      $img = [System.Drawing.Image]::FromFile($dest)
      $w = $img.Width
      $hh = $img.Height
      $img.Dispose()
    } catch { continue }
    if ($w -lt 300 -or $hh -lt 300) { continue }
    Write-Output ("  OK {0}  {1}x{2}  {3} KB" -f $j.key, $w, $hh, [math]::Round($sz / 1KB))
    $saved = $true
  }
  if (-not $saved) { Write-Output ("  MISS " + $j.key) }
  Start-Sleep -Milliseconds 400
}
