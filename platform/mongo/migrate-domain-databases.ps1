param(
  [Parameter(Mandatory=$true)][string]$StackName,
  [switch]$CopyLegacyData
)
$ErrorActionPreference='Stop'
if(-not $CopyLegacyData){throw 'Pass -CopyLegacyData to copy legacy sic_platform data. The source database is retained.'}
$mongo=(docker ps --filter "name=${StackName}_mongo1.1" --format '{{.Names}}'|Select-Object -First 1)
if(-not $mongo){throw "Mongo task ${StackName}_mongo1.1 is not running."}
$sourceCheck=docker exec $mongo mongosh --quiet --eval "db.getSiblingDB('sic_platform').getCollectionNames().length"
if($LASTEXITCODE -ne 0){throw 'Could not inspect legacy sic_platform database.'}
Write-Output "Legacy collection count: $sourceCheck. Copy is upsert-based and preserves source collections."
$scriptText = Get-Content '.\platform\mongo\migrate-domain-databases.js' -Raw
$scriptText | docker exec -i $mongo mongosh --quiet
if($LASTEXITCODE -ne 0){throw 'MongoDB data copy failed.'}
Write-Output 'Migration completed. Compare Users, Sensors, and Communities counts before redeploying services.'
