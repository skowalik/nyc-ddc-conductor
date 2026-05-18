@description('Resource location')
param location string
param resourceToken string
param tags object
param principalId string
@secure()
param postgresAdminPassword string

var abbrs = loadJsonContent('../abbreviations.json')
var postgresAdminUser = 'ddcadmin'
var postgresDatabase = 'risk_library'

// ---------------- User-assigned managed identity ----------------
resource uami 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${abbrs.managedIdentityUserAssigned}${resourceToken}'
  location: location
  tags: tags
}

// ---------------- Log Analytics + App Insights ----------------
resource laws 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${abbrs.logAnalyticsWorkspace}${resourceToken}'
  location: location
  tags: tags
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource appi 'Microsoft.Insights/components@2020-02-02' = {
  name: '${abbrs.applicationInsights}${resourceToken}'
  location: location
  tags: tags
  kind: 'web'
  properties: {
    Application_Type: 'web'
    WorkspaceResourceId: laws.id
  }
}

// ---------------- Key Vault ----------------
resource kv 'Microsoft.KeyVault/vaults@2024-04-01-preview' = {
  name: '${abbrs.keyVault}${resourceToken}'
  location: location
  tags: tags
  properties: {
    sku: { family: 'A', name: 'standard' }
    tenantId: subscription().tenantId
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 7
    enablePurgeProtection: true
  }
}

// Give the deploying user + UAMI Key Vault Secrets Officer
var kvSecretsOfficerRoleId = 'b86a8fe4-44ce-4948-aee5-eccb2c155cd7'
resource kvRoleUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(principalId)) {
  name: guid(kv.id, principalId, kvSecretsOfficerRoleId)
  scope: kv
  properties: {
    principalId: principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsOfficerRoleId)
    principalType: 'User'
  }
}
resource kvRoleUami 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(kv.id, uami.id, kvSecretsOfficerRoleId)
  scope: kv
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', kvSecretsOfficerRoleId)
    principalType: 'ServicePrincipal'
  }
}

// Stash the postgres password as a secret
resource pgSecret 'Microsoft.KeyVault/vaults/secrets@2024-04-01-preview' = {
  name: 'postgres-admin-password'
  parent: kv
  properties: { value: postgresAdminPassword }
  dependsOn: [ kvRoleUami ]
}

// ---------------- ACR ----------------
resource acr 'Microsoft.ContainerRegistry/registries@2023-11-01-preview' = {
  name: '${abbrs.containerRegistry}${resourceToken}'
  location: location
  tags: tags
  sku: { name: 'Basic' }
  properties: {
    adminUserEnabled: false
    publicNetworkAccess: 'Enabled'
  }
}

var acrPullRoleId = '7f951dda-4ed3-4680-a7ca-43fe172d538d'
resource acrPullUami 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(acr.id, uami.id, acrPullRoleId)
  scope: acr
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', acrPullRoleId)
    principalType: 'ServicePrincipal'
  }
}

// Allow the deploying user to push images
var acrPushRoleId = '8311e382-0749-4cb8-b61a-304f252e45ec'
resource acrPushUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(principalId)) {
  name: guid(acr.id, principalId, acrPushRoleId)
  scope: acr
  properties: {
    principalId: principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', acrPushRoleId)
    principalType: 'User'
  }
}

// ---------------- Storage account + File Share (for Conductor persistent volume) ----------------
resource st 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: '${abbrs.storageAccount}${resourceToken}'
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: { name: 'Standard_LRS' }
  properties: {
    allowSharedKeyAccess: true
    minimumTlsVersion: 'TLS1_2'
    publicNetworkAccess: 'Enabled'
  }
}
resource fileServices 'Microsoft.Storage/storageAccounts/fileServices@2023-05-01' = {
  parent: st
  name: 'default'
}
resource conductorShare 'Microsoft.Storage/storageAccounts/fileServices/shares@2023-05-01' = {
  parent: fileServices
  name: 'conductor-data'
  properties: { shareQuota: 50 }
}
resource dataShare 'Microsoft.Storage/storageAccounts/fileServices/shares@2023-05-01' = {
  parent: fileServices
  name: 'ddc-documents'
  properties: { shareQuota: 100 }
}

// ---------------- Container Apps Environment ----------------
resource cae 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${abbrs.containerAppsEnvironments}${resourceToken}'
  location: location
  tags: tags
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: laws.properties.customerId
        sharedKey: laws.listKeys().primarySharedKey
      }
    }
    workloadProfiles: [
      { name: 'Consumption', workloadProfileType: 'Consumption' }
    ]
  }
}

resource caeStorageConductor 'Microsoft.App/managedEnvironments/storages@2024-03-01' = {
  parent: cae
  name: 'conductor-data'
  properties: {
    azureFile: {
      accountName: st.name
      accountKey: st.listKeys().keys[0].value
      shareName: conductorShare.name
      accessMode: 'ReadWrite'
    }
  }
}
resource caeStorageDocs 'Microsoft.App/managedEnvironments/storages@2024-03-01' = {
  parent: cae
  name: 'ddc-documents'
  properties: {
    azureFile: {
      accountName: st.name
      accountKey: st.listKeys().keys[0].value
      shareName: dataShare.name
      accessMode: 'ReadWrite'
    }
  }
}

// ---------------- Postgres Flexible Server ----------------
resource pg 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: '${abbrs.databasesPostgresServer}${resourceToken}'
  location: location
  tags: tags
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    administratorLogin: postgresAdminUser
    administratorLoginPassword: postgresAdminPassword
    storage: { storageSizeGB: 32 }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    network: { publicNetworkAccess: 'Enabled' }
    highAvailability: { mode: 'Disabled' }
  }
}
resource pgDb 'Microsoft.DBforPostgreSQL/flexibleServers/databases@2024-08-01' = {
  parent: pg
  name: postgresDatabase
  properties: { charset: 'UTF8', collation: 'en_US.UTF8' }
}
resource pgFwAzure 'Microsoft.DBforPostgreSQL/flexibleServers/firewallRules@2024-08-01' = {
  parent: pg
  name: 'allow-azure'
  properties: { startIpAddress: '0.0.0.0', endIpAddress: '0.0.0.0' }
}

// ---------------- Doc Intelligence ----------------
resource docIntel 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: '${abbrs.cognitiveServicesDocIntelligence}${resourceToken}'
  location: location
  tags: tags
  kind: 'FormRecognizer'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: '${abbrs.cognitiveServicesDocIntelligence}${resourceToken}'
    publicNetworkAccess: 'Enabled'
  }
}
var cogServicesUserRoleId = 'a97b65f3-24c7-4388-baec-2e87135dc908'
resource docIntelRole 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(docIntel.id, uami.id, cogServicesUserRoleId)
  scope: docIntel
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', cogServicesUserRoleId)
    principalType: 'ServicePrincipal'
  }
}

// ---------------- Azure AI Search ----------------
resource search 'Microsoft.Search/searchServices@2024-06-01-preview' = {
  name: '${abbrs.searchSearchServices}${resourceToken}'
  location: location
  tags: tags
  sku: { name: 'basic' }
  properties: {
    replicaCount: 1
    partitionCount: 1
    hostingMode: 'default'
    publicNetworkAccess: 'enabled'
    authOptions: { aadOrApiKey: { aadAuthFailureMode: 'http401WithBearerChallenge' } }
  }
}
var searchIndexDataContribRoleId = '8ebe5a00-799e-43f5-93ac-243d3dce84a7'
var searchServiceContribRoleId = '7ca78c08-252a-4471-8644-bb5ff32d4ba0'
resource searchRoleData 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(search.id, uami.id, searchIndexDataContribRoleId)
  scope: search
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', searchIndexDataContribRoleId)
    principalType: 'ServicePrincipal'
  }
}
resource searchRoleSvc 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(search.id, uami.id, searchServiceContribRoleId)
  scope: search
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', searchServiceContribRoleId)
    principalType: 'ServicePrincipal'
  }
}

// ---------------- Azure OpenAI + gpt-4o-mini deployment ----------------
resource aoai 'Microsoft.CognitiveServices/accounts@2024-10-01' = {
  name: '${abbrs.openAiAccount}${resourceToken}'
  location: location
  tags: tags
  kind: 'OpenAI'
  sku: { name: 'S0' }
  properties: {
    customSubDomainName: '${abbrs.openAiAccount}${resourceToken}'
    publicNetworkAccess: 'Enabled'
  }
}
resource aoaiDeployment 'Microsoft.CognitiveServices/accounts/deployments@2024-10-01' = {
  parent: aoai
  name: 'gpt-4o-mini'
  sku: { name: 'GlobalStandard', capacity: 50 }
  properties: {
    model: { format: 'OpenAI', name: 'gpt-4o-mini', version: '2024-07-18' }
  }
}
var openAiUserRoleId = '5e0bd9bd-7b93-4f28-af87-19fc36ad61bd'
resource aoaiRoleUami 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(aoai.id, uami.id, openAiUserRoleId)
  scope: aoai
  properties: {
    principalId: uami.properties.principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', openAiUserRoleId)
    principalType: 'ServicePrincipal'
  }
}
resource aoaiRoleUser 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (!empty(principalId)) {
  name: guid(aoai.id, principalId, openAiUserRoleId)
  scope: aoai
  properties: {
    principalId: principalId
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', openAiUserRoleId)
    principalType: 'User'
  }
}

// ---------------- Azure AI Foundry (Hub + Project) ----------------
// AI Foundry Hub
resource foundryHub 'Microsoft.MachineLearningServices/workspaces@2024-10-01-preview' = {
  name: '${abbrs.machineLearningWorkspace}hub-${resourceToken}'
  location: location
  tags: tags
  kind: 'Hub'
  identity: { type: 'SystemAssigned' }
  properties: {
    friendlyName: 'NYC DDC Foundry Hub'
    storageAccount: st.id
    keyVault: kv.id
    applicationInsights: appi.id
    containerRegistry: acr.id
    publicNetworkAccess: 'Enabled'
  }
}
// AI Foundry Project
resource foundryProject 'Microsoft.MachineLearningServices/workspaces@2024-10-01-preview' = {
  name: '${abbrs.machineLearningWorkspace}proj-${resourceToken}'
  location: location
  tags: tags
  kind: 'Project'
  identity: { type: 'SystemAssigned' }
  properties: {
    friendlyName: 'NYC DDC Risk Demo Project'
    hubResourceId: foundryHub.id
  }
}

// ---------------- Container Apps ----------------

// Conductor standalone
resource conductorApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-conductor-${resourceToken}'
  location: location
  tags: union(tags, { 'azd-service-name': 'conductor' })
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${uami.id}': {} } }
  properties: {
    managedEnvironmentId: cae.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8080
        transport: 'auto'
        corsPolicy: { allowedOrigins: ['*'], allowedMethods: ['*'], allowedHeaders: ['*'] }
      }
      registries: [ { server: acr.properties.loginServer, identity: uami.id } ]
    }
    template: {
      containers: [
        {
          name: 'conductor'
          image: 'conductoross/conductor-standalone:3.15.0'
          resources: { cpu: 4, memory: '8Gi' }
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
  dependsOn: [ acrPullUami ]
}

// API (FastAPI)
resource apiApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-api-${resourceToken}'
  location: location
  tags: union(tags, { 'azd-service-name': 'api' })
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${uami.id}': {} } }
  properties: {
    managedEnvironmentId: cae.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 8000
        transport: 'auto'
        corsPolicy: { allowedOrigins: ['*'], allowedMethods: ['*'], allowedHeaders: ['*'] }
      }
      registries: [ { server: acr.properties.loginServer, identity: uami.id } ]
      secrets: [ { name: 'pg-password', value: postgresAdminPassword } ]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: 'mcr.microsoft.com/k8se/quickstart:latest'
          resources: { cpu: '0.5', memory: '1Gi' }
          env: [
            { name: 'RISK_PG_DSN', value: 'host=${pg.properties.fullyQualifiedDomainName} port=5432 dbname=${postgresDatabase} user=${postgresAdminUser} password=${postgresAdminPassword} sslmode=require' }
            { name: 'CONDUCTOR_URL', value: 'https://${conductorApp.properties.configuration.ingress.fqdn}/api' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appi.properties.ConnectionString }
            { name: 'CORS_ORIGINS', value: '*' }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 3 }
    }
  }
  dependsOn: [ acrPullUami, pgFwAzure ]
}

// Workers
resource workersApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-workers-${resourceToken}'
  location: location
  tags: union(tags, { 'azd-service-name': 'workers' })
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${uami.id}': {} } }
  properties: {
    managedEnvironmentId: cae.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [ { server: acr.properties.loginServer, identity: uami.id } ]
      secrets: [ { name: 'pg-password', value: postgresAdminPassword } ]
    }
    template: {
      containers: [
        {
          name: 'workers'
          image: 'mcr.microsoft.com/k8se/quickstart:latest'
          resources: { cpu: 1, memory: '2Gi' }
          env: [
            { name: 'RISK_PG_DSN', value: 'host=${pg.properties.fullyQualifiedDomainName} port=5432 dbname=${postgresDatabase} user=${postgresAdminUser} password=${postgresAdminPassword} sslmode=require' }
            { name: 'CONDUCTOR_URL', value: 'https://${conductorApp.properties.configuration.ingress.fqdn}/api' }
            { name: 'APPLICATIONINSIGHTS_CONNECTION_STRING', value: appi.properties.ConnectionString }
            { name: 'AZURE_CLIENT_ID', value: uami.properties.clientId }
            { name: 'DOC_INTELLIGENCE_ENDPOINT', value: docIntel.properties.endpoint }
            { name: 'AI_SEARCH_ENDPOINT', value: 'https://${search.name}.search.windows.net' }
            { name: 'AZURE_OPENAI_ENDPOINT', value: aoai.properties.endpoint }
            { name: 'AZURE_OPENAI_DEPLOYMENT', value: aoaiDeployment.name }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 2 }
    }
  }
  dependsOn: [ acrPullUami, pgFwAzure ]
}

// Web (Next.js)
resource webApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-web-${resourceToken}'
  location: location
  tags: union(tags, { 'azd-service-name': 'web' })
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${uami.id}': {} } }
  properties: {
    managedEnvironmentId: cae.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3000
        transport: 'auto'
      }
      registries: [ { server: acr.properties.loginServer, identity: uami.id } ]
    }
    template: {
      containers: [
        {
          name: 'web'
          image: 'mcr.microsoft.com/k8se/quickstart:latest'
          resources: { cpu: '0.5', memory: '1Gi' }
          env: [
            { name: 'NEXT_PUBLIC_API_BASE', value: 'https://${apiApp.properties.configuration.ingress.fqdn}' }
            { name: 'NEXT_PUBLIC_CONDUCTOR_UI', value: 'https://${conductorApp.properties.configuration.ingress.fqdn}' }
            { name: 'NEXT_PUBLIC_USE_MOCKS', value: '0' }
          ]
        }
      ]
      scale: { minReplicas: 1, maxReplicas: 3 }
    }
  }
  dependsOn: [ acrPullUami ]
}

// ---------------- outputs ----------------
output acrLoginServer string = acr.properties.loginServer
output acrName string = acr.name
output containerAppsEnvId string = cae.id
output containerAppsEnvName string = cae.name
output containerAppsEnvDomain string = cae.properties.defaultDomain
output keyVaultName string = kv.name
output keyVaultEndpoint string = kv.properties.vaultUri
output appInsightsConnectionString string = appi.properties.ConnectionString
output logAnalyticsWorkspaceId string = laws.id
output postgresHost string = pg.properties.fullyQualifiedDomainName
output postgresDatabase string = postgresDatabase
output postgresAdminUser string = postgresAdminUser
output docIntelligenceEndpoint string = docIntel.properties.endpoint
output aiSearchEndpoint string = 'https://${search.name}.search.windows.net'
output aiSearchName string = search.name
output openAiEndpoint string = aoai.properties.endpoint
output openAiDeployment string = aoaiDeployment.name
output foundryProjectEndpoint string = foundryProject.properties.discoveryUrl
output foundryProjectName string = foundryProject.name
output managedIdentityClientId string = uami.properties.clientId
output managedIdentityPrincipalId string = uami.properties.principalId
output storageAccountName string = st.name
output apiBaseUrl string = 'https://${apiApp.properties.configuration.ingress.fqdn}'
output webBaseUrl string = 'https://${webApp.properties.configuration.ingress.fqdn}'
output conductorBaseUrl string = 'https://${conductorApp.properties.configuration.ingress.fqdn}'
output conductorUiUrl string = 'https://${conductorApp.properties.configuration.ingress.fqdn}'
