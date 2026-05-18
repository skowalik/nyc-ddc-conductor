# Post-provision hook: apply Postgres schema, seed Golden risks, register Conductor workflows.
$ErrorActionPreference = 'Stop'
Write-Host "==> Post-provision: configure Postgres + Conductor"

$pgHost = (azd env get-value POSTGRES_HOST)
$pgDb   = (azd env get-value POSTGRES_DB)
$pgUser = (azd env get-value POSTGRES_USER)
$conductor = (azd env get-value CONDUCTOR_BASE_URL)

# Resolve Postgres password from Key Vault
$kvName = (azd env get-value AZURE_KEY_VAULT_NAME)
$pgPw = az keyvault secret show --vault-name $kvName --name postgres-admin-password --query value -o tsv

if (-not $pgPw) { throw "Could not read postgres password from Key Vault $kvName" }

# Add the deploying user's public IP to Postgres firewall (idempotent)
try {
  $myIp = (Invoke-RestMethod -Uri "https://api.ipify.org?format=json").ip
  $rg = (azd env get-value AZURE_RESOURCE_GROUP)
  $pgName = ($pgHost -split '\.')[0]
  Write-Host "Adding firewall rule for $myIp on $pgName"
  az postgres flexible-server firewall-rule create --resource-group $rg --name $pgName --rule-name "deployer-$($myIp -replace '\.','-')" --start-ip-address $myIp --end-ip-address $myIp | Out-Null
} catch {
  Write-Warning "Could not add firewall rule: $_"
}

$env:PGPASSWORD = $pgPw
$env:RISK_PG_DSN = "host=$pgHost port=5432 dbname=$pgDb user=$pgUser password=$pgPw sslmode=require"

Write-Host "==> Ensuring Python deps (psycopg)"
python -m pip install --quiet "psycopg[binary]>=3.1" requests | Out-Null

Write-Host "==> Applying schema"
python scripts/apply_schema.py

Write-Host "==> Seeding Golden library"
python scripts/seed_golden.py
python scripts/seed_projects.py

Write-Host "==> Registering Conductor workflows"
$env:CONDUCTOR_URL = "$conductor/api"
# Wait for Conductor to be healthy
$tries = 0
$ok = $false
while ($tries -lt 30 -and -not $ok) {
  try {
    $null = Invoke-RestMethod -Uri "$conductor/api/metadata/workflow" -TimeoutSec 10
    $ok = $true
  } catch { Start-Sleep 10; $tries++ }
}
if (-not $ok) { Write-Warning "Conductor not reachable after 30 tries; attempting registration anyway" }
python scripts/register_workflows.py

Write-Host "==> Done. Web URL: $(azd env get-value WEB_BASE_URL)"
