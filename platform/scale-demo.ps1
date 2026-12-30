param(
  [string]$StackName = 'sic',
  [ValidateRange(2,100)][int]$TargetReplicas = 4,
  [ValidateRange(2,100)][int]$RestoreReplicas = 2
)
$ErrorActionPreference = 'Stop'
$service = "${StackName}_sensors"

function Get-ReplicaState {
  $line = docker service ls --filter "name=$service" --format '{{.Name}}|{{.Replicas}}' | Select-Object -First 1
  if ($LASTEXITCODE -ne 0 -or -not $line) { throw "Cannot find service $service." }
  return ($line -split '\|')[-1]
}
function Wait-ReplicaState([string]$Expected) {
  $deadline = (Get-Date).AddMinutes(3)
  do {
    $actual = Get-ReplicaState
    if ($actual -eq $Expected) { return }
    Start-Sleep -Seconds 3
  } while ((Get-Date) -lt $deadline)
  throw "Timed out waiting for $service to reach $Expected; last state was $actual."
}

$before = Get-ReplicaState
Write-Output "Before: $service $before"
docker service scale "${service}=${TargetReplicas}"
if ($LASTEXITCODE -ne 0) { throw 'Scale-up command failed.' }
Wait-ReplicaState "$TargetReplicas/$TargetReplicas"
Write-Output "Scaled: $service $(Get-ReplicaState)"
try {
  ./platform/verify.ps1
} finally {
  docker service scale "${service}=${RestoreReplicas}"
  if ($LASTEXITCODE -ne 0) { throw 'Restore-scale command failed.' }
  Wait-ReplicaState "$RestoreReplicas/$RestoreReplicas"
  Write-Output "Restored: $service $(Get-ReplicaState)"
}
