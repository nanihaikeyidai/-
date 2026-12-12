param([string]$Runtime)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!$Runtime) {
  if (Test-Path './FrameLens.exe') { $Runtime = $PSScriptRoot }
  else { $Runtime = Join-Path $PSScriptRoot '../FrameLens' }
}
$Runtime = (Resolve-Path $Runtime).Path
$src = Join-Path $PSScriptRoot 'app'
if (!(Test-Path $src)) { $src = Join-Path $PSScriptRoot 'resources/app' }
$dst = Join-Path $PSScriptRoot 'dist/FrameLens'
if (Test-Path $dst) { throw 'Move existing dist/FrameLens before rebuilding.' }
if (!(Test-Path "$Runtime/resources/ffmpeg.exe") -or !(Test-Path "$Runtime/FrameLens.exe")) {throw 'Specify -Runtime with the unpacked FrameLens folder.'}
foreach ($name in @('opencv.js','trace_processor_shell.exe','OpenCV-Perfetto-LICENSE.txt')) {
  if (!(Test-Path "$Runtime/resources/$name")) { throw "Use FrameLens 1.3 runtime. Missing $name" }
}
New-Item -ItemType Directory -Path "$dst/resources" -Force | Out-Null
Get-ChildItem -LiteralPath $Runtime -File | Copy-Item -Destination $dst
Copy-Item "$Runtime/locales" "$dst/locales" -Recurse
Get-ChildItem -LiteralPath "$Runtime/resources" -File | Copy-Item -Destination "$dst/resources"
New-Item -ItemType Directory -Path "$dst/resources/app" -Force | Out-Null
Get-ChildItem -LiteralPath $src -File | Where-Object { $_.Extension -in '.js','.css','.html' -or $_.Name -eq 'package.json' } | Copy-Item -Destination "$dst/resources/app"
if (Test-Path "$Runtime/FrameLens-demo.mp4") { Copy-Item "$Runtime/FrameLens-demo.mp4" $dst }
Copy-Item README.txt,demo.mp4,build.ps1,framelens.cmd,FrameLens-Web.cmd,CLI.md $dst -Force
Compress-Archive -Path $dst -DestinationPath dist/FrameLens-win-x64.zip
Write-Host "Built $dst/FrameLens.exe"
