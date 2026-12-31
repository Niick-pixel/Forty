# CI only, on Windows: installs the released 2.0.0 (Mind Gym), updates it the way the updater does,
# and checks that one app is left, called Forty, with the program file autostart points at.
$ErrorActionPreference = 'Stop'
$bad = 0
function Check($what, $ok) { if ($ok) { Write-Host "ok   $what" } else { Write-Host "BAD  $what"; $script:bad++ } }
function Entries { @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -match '^(Mind Gym|Forty)' }) }
function Links { @(Get-ChildItem ([Environment]::GetFolderPath('Desktop')), ([Environment]::GetFolderPath('Programs')), ([Environment]::GetFolderPath('CommonDesktopDirectory')), ([Environment]::GetFolderPath('CommonPrograms')) -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | Where-Object { $_.BaseName -match '^(Mind Gym|Forty)' }) }

$old = Join-Path $env:RUNNER_TEMP 'old.exe'
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest 'https://github.com/Niick-pixel/Level-up-IQ/releases/download/v2.0.0/MindGym-Setup-2.0.0.exe' -OutFile $old
Start-Process $old '/S' -Wait
$before = Entries
Check "2.0.0 is installed: $($before.DisplayName)" ($before.Count -eq 1)
$exe = ($before[0].DisplayIcon -split ',')[0].Trim('"')
Check "its program file is there: $exe" (Test-Path $exe)
$links = Links
Check "with shortcuts: $($links.BaseName -join ', ')" ($links.Count -ge 1)

$new = (Get-ChildItem dist -Filter 'Forty-Setup-*.exe')[0].FullName
Start-Process $new '--updated', '/S' -Wait
$after = Entries
Check "one app is listed: $($after.DisplayName -join ', ')" ($after.Count -eq 1 -and $after[0].DisplayName -match '^Forty')
Check 'the same program file is there, so autostart and pins still work' (Test-Path $exe)
Check "and it is the new one: $((Get-Item $exe).VersionInfo.ProductName) $((Get-Item $exe).VersionInfo.ProductVersion)" ((Get-Item $exe).VersionInfo.ProductName -eq 'Forty')
$links2 = Links
Check "the shortcuts are renamed: $($links2.BaseName -join ', ')" ($links2.Count -eq $links.Count -and -not ($links2 | Where-Object BaseName -ne 'Forty'))
$sh = New-Object -ComObject WScript.Shell
Check 'and they open the program' (-not ($links2 | Where-Object { $sh.CreateShortcut($_.FullName).TargetPath -ne $exe }))

# A button on an old notification: Forty was closed, Windows starts it again and hands the press over.
$id = '{6B0C7E52-3F0B-4C39-9C53-40F0A7D3E140}'; $took = $false; $key = "HKCU:\Software\Classes\CLSID\$id\LocalServer32"
function Mine { @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe }) }
Start-Process $exe '--hidden'; for ($i = 0; $i -lt 40 -and -not (Test-Path $key); $i++) { Start-Sleep 1 }
Check "Windows knows which program answers a notification: $((Get-ItemProperty $key -ErrorAction SilentlyContinue).'(default)')" ((Get-ItemProperty $key -ErrorAction SilentlyContinue).'(default)' -like "*$exe*")
$here = Split-Path $exe; Check 'the part that talks to Windows is unpacked' ((Get-ChildItem (Join-Path $here 'resources/app.asar.unpacked/node_modules') -Recurse -Filter 'koffi.node' -ErrorAction SilentlyContinue | Where-Object FullName -match 'win32-x64|win32_x64').Count -ge 1)
Check 'an open Forty holds its lockfile' (Test-Path (Join-Path $env:APPDATA 'Mind Gym/lockfile')) # this is how Forty sees whether Focus Point is still open
Mine | Stop-Process -Force; Start-Sleep 3; Check 'Forty is closed' ((Mine).Count -eq 0)
try { & "$PSScriptRoot/press-toast.ps1" $id 'com.mindgym.app' 'type=action&action=0&tag=nag.plan.0'; $took = $true } catch { Write-Host "     $_" }
for ($i = 0; $i -lt 20 -and (Mine).Count -eq 0; $i++) { Start-Sleep 1 }
Check 'a press on a button starts it again' ((Mine).Count -gt 0)
Check 'and Forty takes the press' $took
Mine | Stop-Process -Force
if ($bad) { exit 1 }
