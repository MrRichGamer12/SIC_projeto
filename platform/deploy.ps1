param(
  [Parameter(Mandatory=$true)][string]$Registry,
  [Parameter(Mandatory=$true)][string]$ImageTag,
  [string]$StackName = 'sic',
  [switch]$PushImages
)
$ErrorActionPreference='Stop'
function Invoke-DockerChecked([string[]]$Args,[string]$Failure){& docker @Args;if($LASTEXITCODE -ne 0){throw $Failure}}
$nodes=@(docker node ls --format '{{.ID}}|{{.Hostname}}|{{.Status}}|{{.ManagerStatus}}')
if($LASTEXITCODE -ne 0){throw 'Cannot read Swarm node inventory.'}
$managers=@($nodes|Where-Object{$_ -match '\|Ready\|Leader$|\|Ready\|Reachable$'})
if($managers.Count -lt 3){throw "HA deployment blocked: need 3 ready Swarm managers; found $($managers.Count). Add nodes first; no stack changes were made."}
$roles=@('edge','identity','sensors','community','analytics')

foreach($role in $roles) {
    $label = "sic-$role"
    $matches = @()

    foreach($line in $nodes) {
        if($line -notmatch '\|Ready\|') {
            continue
        }

        $id = $line.Split('|')[0]

        $labels = docker node inspect $id --format '{{range $key,$value := .Spec.Labels}}{{printf "%s=%s " $key $value}}{{end}}'

        if($labels -match "$label=true(\s|$)") {
            $matches += $id
        }
    }

    if($matches.Count -lt 2) {
        throw "HA deployment blocked: role '$role' has $($matches.Count) Ready labelled node(s); need two distinct hosts."
    }
}
$gatewayTasks=@(docker service ps "${StackName}_gateway" --filter desired-state=running --format '{{.Node}}')
if($gatewayTasks.Count -ge 2 -and @($gatewayTasks | Select-Object -Unique).Count -lt 2){throw 'HA deployment blocked: host-published port 8080 has multiple gateway tasks on one node; resolve the port collision first.'}
$secrets=@(docker secret ls --format '{{.Name}}')
if($LASTEXITCODE -ne 0){throw 'Cannot inspect Swarm secrets.'}
foreach($name in @('jwt_secret','mongodb_uri_v2')){if($secrets -notcontains $name){throw "Required Swarm secret '$name' is missing. Run setup-atlas-secrets.ps1; values will not be printed."}}
if(-not $PushImages){throw 'Pass -PushImages so every Swarm node can pull registry-tagged images. No stack changes were made.'}
$services=@('gateway','identity','sensors','community','analytics')
foreach($service in $services){$context = if($service -eq 'gateway') {
    '.\platform\gateway'
} else {
    ".\platform\services\$service"
};$image="$Registry/sic-${service}:$ImageTag";Invoke-DockerChecked @('build','-t',$image,$context) "Build failed for $service.";Invoke-DockerChecked @('push',$image) "Push failed for $image."}
$env:REGISTRY=$Registry;$env:IMAGE_TAG=$ImageTag
Invoke-DockerChecked @('stack','deploy','--with-registry-auth','-c','platform/stack.yml',$StackName) 'Application stack deployment failed.'
$servicesToWait=@('gateway','identity','sensors','community','analytics');$deadline=(Get-Date).AddMinutes(5)
do{$ready=$true;foreach($service in $servicesToWait){$replicas=docker service ls --filter "name=${StackName}_${service}" --format '{{.Replicas}}'|Select-Object -First 1;if(-not $replicas){$ready=$false;continue};$parts=$replicas -split '/';if($parts.Count -ne 2 -or $parts[0] -ne $parts[1]){$ready=$false}};if($ready){break};Start-Sleep -Seconds 5}while((Get-Date)-lt $deadline)
if(-not $ready){docker stack services $StackName;throw 'Application replicas did not converge.'}
docker stack services $StackName
Write-Output "Deployed $StackName. Verify placement with docker service ps ${StackName}_gateway; Atlas is the external database."
