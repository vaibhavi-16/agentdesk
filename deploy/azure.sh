#!/usr/bin/env bash
# Deploys AgentDesk to Azure Container Apps. NOT TESTED: needs an Azure subscription.
# Usage: az login && ANTHROPIC_API_KEY=... PG_PASSWORD=... ./deploy/azure.sh
set -euo pipefail
RG=${RG:-agentdesk-rg}; LOC=${LOC:-westeurope}; SUFFIX=${SUFFIX:-$RANDOM}
ACR=agentdeskacr$SUFFIX; PG=agentdesk-pg-$SUFFIX; ENVN=agentdesk-env
: "${PG_PASSWORD:?set PG_PASSWORD}"; : "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"

az group create -n $RG -l $LOC
az acr create -n $ACR -g $RG --sku Basic --admin-enabled true
az acr build -r $ACR -t agentdesk-api:latest .

az postgres flexible-server create -g $RG -n $PG -l $LOC --admin-user agentdesk \
  --admin-password "$PG_PASSWORD" --database-name agentdesk --sku-name Standard_B1ms \
  --tier Burstable --public-access 0.0.0.0 --yes
az redis create -g $RG -n agentdesk-redis-$SUFFIX -l $LOC --sku Basic --vm-size c0
REDIS_KEY=$(az redis list-keys -g $RG -n agentdesk-redis-$SUFFIX --query primaryKey -o tsv)

az containerapp env create -n $ENVN -g $RG -l $LOC
az containerapp create -n agentdesk-api -g $RG --environment $ENVN \
  --image $ACR.azurecr.io/agentdesk-api:latest --target-port 8000 --ingress external \
  --registry-server $ACR.azurecr.io \
  --secrets anthropic="$ANTHROPIC_API_KEY" db="postgresql+psycopg://agentdesk:$PG_PASSWORD@$PG.postgres.database.azure.com:5432/agentdesk?sslmode=require" \
            redis="rediss://:$REDIS_KEY@agentdesk-redis-$SUFFIX.redis.cache.windows.net:6380/0" \
  --env-vars ANTHROPIC_API_KEY=secretref:anthropic DATABASE_URL=secretref:db REDIS_URL=secretref:redis \
  --min-replicas 1 --max-replicas 3
az containerapp show -n agentdesk-api -g $RG --query properties.configuration.ingress.fqdn -o tsv
