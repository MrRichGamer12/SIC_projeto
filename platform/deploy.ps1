param(
  [Parameter(Mandatory=$true)][string]$Registry,
  [Parameter(Mandatory=$true)][string]$ImageTag,
  [string]$StackName = 'sic',
  [switch]$PushImages,
  [switch]$CopyLegacyData
)
$ErrorActionPreference = 'Stop'

function Invoke-DockerChecked([string[]]$Args, [string]$Failure) {
  & docker @Args
  if ($LASTEXITCODE -ne 0) { throw $Failure }
}

$nodes = @(docker node ls --format '{{.ID}}|{{.Hostname}}|{{.Status}}|{{.ManagerStatus}}')
if ($LASTEXITCODE -ne 0) { throw 'Unable to read Swarm nodes; initialize/join this host to Swarm first.' }
$readyManagers = @($nodes | Where-Object { $_ -match '\|Ready\|Leader$|\|Ready\|Reachable$' })
if ($readyManagers.Count -lt 3) { throw "HA deployment blocked: found $($readyManagers.Count) ready managers; this project requires three for its HA deployment profile. No stack/data changes were made." }
$labelNodes=@{}
foreach($label in @('sic-db=1','sic-db=2','sic-db=3')){
  $found=$null
  foreach($line in $nodes){$id=$line.Split('|')[0];if($line -notmatch '\|Ready\|'){continue};$nodeLabels=docker node inspect $id --format '{{range $key,$value := .Spec.Labels}}{{printf "%s=%s " $key $value}}{{end}}';if($nodeLabels -match [regex]::Escape($label)){$found=$id;break}}
  if(-not $found){throw "HA deployment blocked: no ready node has label $label. No stack/data changes were made."}
  if($labelNodes.Values -contains $found){throw "HA deployment blocked: $label must be on a distinct node. No stack/data changes were made."}
  $labelNodes[$label]=$found
}
$secret=docker secret ls --filter name=jwt_secret --format '{{.Name}}'
if($LASTEXITCODE -ne 0 -or -not($secret -contains 'jwt_secret')){throw 'Required external Swarm secret jwt_secret is missing. No stack/data changes were made.'}

$services=@('gateway','identity','sensors','community','analytics')
foreach($service in $services){$context=if($service -eq 'gateway'){'.\platform\gateway'}else{".\platform\services\$service"};$image="$Registry/sic-${service}:$ImageTag";Invoke-DockerChecked @('build','-t',$image,$context) "Build failed for $service.";if($PushImages){Invoke-DockerChecked @('push',$image) "Push failed for $image."}}
if(-not $PushImages){throw 'Images built locally, but deployment was stopped. Re-run with -PushImages to publish images accessible from every Swarm node.'}
if ($CopyLegacyData) {
  $mongo = docker ps --filter "name=$($StackName)_mongo1.1" --format '{{.Names}}' | Select-Object -First 1
  if (-not $mongo) { throw "Copy requested but MongoDB task $($StackName)_mongo1.1 is not running; no deployment made." }
  Write-Warning 'Copying legacy sic_platform collections by upsert. Back up MongoDB first; source collections are retained.'
  $migration = Get-Content '.\\platform\\mongo\\migrate-domain-databases.js' -Raw
  $migration | docker exec -i $mongo mongosh --host mongo1 --quiet
  if ($LASTEXITCODE -ne 0) { throw 'Legacy copy failed; stack deployment was not started.' }
}
if ($CopyLegacyData) {
  $mongo = docker ps --filter "name=$($StackName)_mongo1.1" --format '{{.Names}}' | Select-Object -First 1
  if (-not $mongo) { throw "Copy requested but MongoDB task $($StackName)_mongo1.1 is not running. Deployment was not started." }
  Write-Warning 'Copying sic_platform collections to the domain databases via upserts; original data is retained. Back up first.'
  $migration = Get-Content '.\\platform\\mongo\\migrate-domain-databases.js' -Raw
  $migration | docker exec -i $mongo mongosh --host mongo1 --quiet
  if ($LASTEXITCODE -ne 0) { throw 'Legacy copy failed; stack deployment was not started.' }
}
$env:REGISTRY=$Registry;$env:IMAGE_TAG=$ImageTag
Invoke-DockerChecked @('stack','deploy','--with-registry-auth','-c','platform/stack.yml',$StackName) 'Stack deployment failed.'
Write-Output 'Waiting for application and MongoDB replicas; mongo-init is a one-shot job and is excluded.'
$deadline=(Get-Date).AddMinutes(5);$appServices=@('gateway','identity','sensors','community','analytics','mongo1','mongo2','mongo3')
do{$allReady=$true;foreach($service in $appServices){$line=docker service ls --filter "name=${StackName}_${service}" --format '{{.Name}}|{{.Replicas}}'|Select-Object -First 1;if(-not $line){$allReady=$false;continue};$counts=($line -split '\|')[-1] -split '/';if($counts.Count -ne 2 -or $counts[0] -ne $counts[1]){$allReady=$false}};if($allReady){break};Start-Sleep -Seconds 5}while((Get-Date)-lt $deadline)
if(-not $allReady){docker stack services $StackName;throw 'Application/database services did not converge.'}
docker stack services $StackName
Write-Output "Deployment converged. Run ./platform/verify.ps1 -BaseUrl http://localhost:8080 ."
