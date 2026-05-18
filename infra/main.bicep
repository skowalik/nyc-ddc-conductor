targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('Name of the environment used to generate a short unique hash for resources')
param environmentName string

@minLength(1)
@description('Primary location for all resources')
param location string = 'eastus2'

@description('Object id of the principal that should get data-plane access (you).')
param principalId string = ''

@secure()
@description('Postgres admin password')
param postgresAdminPassword string

var abbrs = loadJsonContent('./abbreviations.json')
var resourceToken = toLower(uniqueString(subscription().id, environmentName, location))
var tags = { 'azd-env-name': environmentName, project: 'nyc-ddc-conductor' }

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: '${abbrs.resourcesResourceGroups}${environmentName}'
  location: location
  tags: tags
}

module main './modules/main.bicep' = {
  name: 'main'
  scope: rg
  params: {
    location: location
    resourceToken: resourceToken
    tags: tags
    principalId: principalId
    postgresAdminPassword: postgresAdminPassword
  }
}

output AZURE_LOCATION string = location
output AZURE_RESOURCE_GROUP string = rg.name
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = main.outputs.acrLoginServer
output AZURE_CONTAINER_REGISTRY_NAME string = main.outputs.acrName
output AZURE_CONTAINER_APPS_ENVIRONMENT_ID string = main.outputs.containerAppsEnvId
output AZURE_CONTAINER_APPS_ENVIRONMENT_NAME string = main.outputs.containerAppsEnvName
output AZURE_CONTAINER_APPS_ENVIRONMENT_DEFAULT_DOMAIN string = main.outputs.containerAppsEnvDomain
output AZURE_KEY_VAULT_NAME string = main.outputs.keyVaultName
output AZURE_KEY_VAULT_ENDPOINT string = main.outputs.keyVaultEndpoint
output APPLICATIONINSIGHTS_CONNECTION_STRING string = main.outputs.appInsightsConnectionString
output LOG_ANALYTICS_WORKSPACE_ID string = main.outputs.logAnalyticsWorkspaceId
output POSTGRES_HOST string = main.outputs.postgresHost
output POSTGRES_DB string = main.outputs.postgresDatabase
output POSTGRES_USER string = main.outputs.postgresAdminUser
output DOC_INTELLIGENCE_ENDPOINT string = main.outputs.docIntelligenceEndpoint
output AI_SEARCH_ENDPOINT string = main.outputs.aiSearchEndpoint
output AI_SEARCH_NAME string = main.outputs.aiSearchName
output AZURE_OPENAI_ENDPOINT string = main.outputs.openAiEndpoint
output AZURE_OPENAI_DEPLOYMENT string = main.outputs.openAiDeployment
output AI_FOUNDRY_PROJECT_ENDPOINT string = main.outputs.foundryProjectEndpoint
output AI_FOUNDRY_PROJECT_NAME string = main.outputs.foundryProjectName
output AZURE_MANAGED_IDENTITY_CLIENT_ID string = main.outputs.managedIdentityClientId
output AZURE_MANAGED_IDENTITY_PRINCIPAL_ID string = main.outputs.managedIdentityPrincipalId
output AZURE_STORAGE_ACCOUNT_NAME string = main.outputs.storageAccountName
output API_BASE_URL string = main.outputs.apiBaseUrl
output WEB_BASE_URL string = main.outputs.webBaseUrl
output CONDUCTOR_BASE_URL string = main.outputs.conductorBaseUrl
output CONDUCTOR_UI_URL string = main.outputs.conductorUiUrl
