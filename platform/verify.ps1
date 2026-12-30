param([string]$BaseUrl = 'http://localhost:8080')
$ErrorActionPreference = 'Stop'
$results = @()
$routes = @(
  @{Name='Gateway health'; Path='/health'},
  @{Name='Identity health'; Path='/api/identity/health'},
  @{Name='Sensors health'; Path='/api/sensors/health'},
  @{Name='Community health'; Path='/api/community/health'},
  @{Name='Identity OpenAPI UI'; Path='/api/identity/docs'},
  @{Name='Sensors OpenAPI UI'; Path='/api/sensors/docs'},
  @{Name='Community OpenAPI UI'; Path='/api/community/docs'},
  @{Name='Analytics OpenAPI UI'; Path='/api/analytics/docs'},
  @{Name='Analytics dashboard'; Path='/api/analytics/dashboard'}
)
foreach ($route in $routes) {
  $response = Invoke-WebRequest -UseBasicParsing -Uri ($BaseUrl + $route.Path) -TimeoutSec 15
  $results += [pscustomobject]@{Route=$route.Name; Status=$response.StatusCode; Result=if($response.StatusCode -eq 200){'PASS'}else{'FAIL'}}
  if ($response.StatusCode -ne 200) { throw "$($route.Name) returned HTTP $($response.StatusCode)." }
}
$graphql = Invoke-RestMethod -Method Post -Uri ($BaseUrl + '/graphql') -ContentType 'application/json' -Body '{"query":"{ dashboard { users sensors communities activeSensors } }"}' -TimeoutSec 20
if ($graphql.errors) { throw ('GraphQL errors: ' + ($graphql.errors | ConvertTo-Json -Compress)) }
$results += [pscustomobject]@{Route='GraphQL dashboard';Status=200;Result='PASS'}
$results | Format-Table -AutoSize
Write-Output 'Routes passed. For node failover, run this script before and after taking one application node offline in a multi-node cluster.'
