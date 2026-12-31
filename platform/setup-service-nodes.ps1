param(
  [Parameter(Mandatory=$true)][string[]]$ManagerAddresses,
  [Parameter(Mandatory=$true)][hashtable]$RoleHostAddresses
)
$ErrorActionPreference='Stop'
$roles=@('edge','identity','sensors','community','analytics')
if($ManagerAddresses.Count -lt 3){throw 'Provide at least 3 Ubuntu manager VM addresses for manager quorum.'}
foreach($role in $roles){if(-not $RoleHostAddresses.ContainsKey($role)){throw "Missing host list for role '$role'."};if(@($RoleHostAddresses[$role]).Count -lt 2){throw "Role '$role' needs at least two Ubuntu hosts for 2-replica separation."}}
$all=@();$all+=@($ManagerAddresses);foreach($role in $roles){$all+=@($RoleHostAddresses[$role])};if(@($all|Select-Object -Unique).Count -ne $all.Count){throw 'Use distinct VM addresses for each assigned host role.'}
$current=(docker node ls --format '{{.ID}}|{{.Hostname}}|{{.Status}}|{{.ManagerStatus}}');if($LASTEXITCODE -ne 0){throw 'Run this from an existing Swarm manager.'}
$managerAddress=(docker info --format '{{.Swarm.NodeAddr}}');if(-not $managerAddress){throw 'Could not determine manager advertise address.'}
$workerToken=(docker swarm join-token -q worker);if(-not $workerToken){throw 'Could not obtain a worker join token.'}
$managerToken=(docker swarm join-token -q manager);if(-not $managerToken){throw 'Could not obtain a manager join token.'}
$joinedNames=@($current|ForEach-Object{($_ -split '\|')[1]})
foreach($host in $ManagerAddresses){if($joinedNames -contains $host){Write-Output "Manager $host already exists in Swarm; skipping join.";continue};Write-Output "On Ubuntu VM $host, run the secure manager join command printed by: docker swarm join-token manager"}
foreach($role in $roles){foreach($host in @($RoleHostAddresses[$role])){if($joinedNames -contains $host){Write-Output "Node $host already exists; setting role label sic-role=$role.";docker node update --label-add "sic-role=$role" $host;if($LASTEXITCODE -ne 0){throw "Failed to label $host"};continue};Write-Output "Joining $host as worker and assigning sic-role=$role";& ssh $host "docker swarm join --token $workerToken ${managerAddress}:2377";if($LASTEXITCODE -ne 0){throw "Worker join failed for $host; check SSH, network ports, and Docker Engine."};docker node update --label-add "sic-role=$role" $host;if($LASTEXITCODE -ne 0){throw "Failed to label $host"}}}
Write-Output 'Check docker node ls and confirm at least two Ready nodes for each role; then deploy the stack.'
Write-Output 'Manager additions are printed as an instruction because manager token use should be performed interactively on each Ubuntu VM.'
