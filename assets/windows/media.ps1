# Forty's media helper: pauses what is playing on this PC when a break starts. You can switch it off in Breather.
# It asks Windows for the players it knows (the ones behind the volume keys: browsers, Spotify, Media Player, …). Fixed commands, no other input:
#   pause -Not <app id>  -> pauses every player that is playing right now, except that app. {"paused":2}
#   count -Not <app id>  -> how many are playing. {"playing":2}
# It only ever sends "pause", never "play" or the play/pause key, so nothing you had stopped can start. What is playing is neither read nor kept.
param([Parameter(Mandatory)][ValidateSet('pause','count')][string]$Do, [ValidatePattern('^[\w.]{0,80}$')][string]$Not = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-For($op, [Type]$type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(4000)) { throw 'Windows did not answer.' }; $t.Result }
$kind = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$manager = Wait-For ($kind::RequestAsync()) $kind
$n = 0
foreach ($s in @($manager.GetSessions())) {
  try {
    if ($Not -and $s.SourceAppUserModelId -eq $Not) { continue }
    if ([string]$s.GetPlaybackInfo().PlaybackStatus -ne 'Playing') { continue }
    if ($Do -eq 'count') { $n++ } elseif (Wait-For ($s.TryPauseAsync()) ([bool])) { $n++ }
  } catch { } # a player that closes meanwhile, or won't be paused: the others still are
}
if ($Do -eq 'count') { $out = @{ playing = $n } } else { $out = @{ paused = $n } }
[Console]::Out.WriteLine(($out | ConvertTo-Json -Compress))
