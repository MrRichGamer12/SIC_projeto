$ErrorActionPreference = 'Stop'

function New-SwarmSecretFromSecurePrompt([string]$Name, [string]$Prompt, [scriptblock]$Validate) {
  $existing = docker secret ls --filter "name=^${Name}$" --format '{{.Name}}'
  if ($LASTEXITCODE -ne 0) { throw "Unable to check Swarm secret $Name." }
  if ($existing -contains $Name) { throw "Swarm secret '$Name' already exists. Rotate it deliberately rather than overwriting it." }

  $secure = Read-Host -Prompt $Prompt -AsSecureString
  $pointer = [IntPtr]::Zero
  $plain = $null
  try {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    if (-not (& $Validate $plain)) { throw "The supplied value is not valid for secret '$Name'." }
    $plain | docker secret create $Name - | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Docker could not create Swarm secret '$Name'." }
    Write-Output "Created Swarm secret '$Name'. Its content was not printed."
  } finally {
    if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $plain = $null
    if ($secure) { $secure.Dispose() }
  }
}

New-SwarmSecretFromSecurePrompt 'mongodb_uri_v2' 'Paste the complete MongoDB Atlas connection URI (input is hidden)' {
  param($value)
  $value -match '^mongodb(\+srv)?://\S+$'
}
New-SwarmSecretFromSecurePrompt 'jwt_secret' 'Enter a separate random JWT signing secret (input is hidden)' {
  param($value)
  $value.Length -ge 32
}
