#!/usr/bin/env bash
# Deploys the built app to an Azure Static Web App.
#
# Uses only ambient Azure CLI credentials (whatever `az` is already logged
# in as - `az login` locally, or a service principal / OIDC / managed
# identity in CI) - no secrets are embedded, prompted for, or written to
# disk anywhere in this script. The Static Web App's deployment token is
# fetched live from that session and held only in memory for the swa deploy
# call.
#
# Safe to re-run: resource provisioning is idempotent, so later runs just
# rebuild and redeploy.
#
# Config: RESOURCE_GROUP, LOCATION, APP_NAME, SKU - loaded from deploy.env
# at the repo root (gitignored, so these Azure resource/account details
# never land in source control). Copy deploy.env.example to deploy.env
# and adjust values, or export the same variables in your shell instead.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

log() { printf '\n==> %s\n' "$1"; }

ENV_FILE="$REPO_ROOT/deploy.env"
if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

: "${RESOURCE_GROUP:?RESOURCE_GROUP not set - copy deploy.env.example to deploy.env and fill it in, or export it}"
: "${LOCATION:?LOCATION not set - copy deploy.env.example to deploy.env and fill it in, or export it}"
: "${APP_NAME:?APP_NAME not set - copy deploy.env.example to deploy.env and fill it in, or export it}"
: "${SKU:?SKU not set - copy deploy.env.example to deploy.env and fill it in, or export it}"

command -v az >/dev/null 2>&1 || {
  echo "error: az (Azure CLI) not found on PATH." >&2
  exit 1
}
command -v npm >/dev/null 2>&1 || {
  echo "error: npm not found on PATH." >&2
  exit 1
}

log "Checking Azure login (ambient credentials)"
if ! az account show >/dev/null 2>&1; then
  echo "error: not logged in to Azure CLI. Run 'az login' first (or set up" >&2
  echo "       a service principal / managed identity) and try again." >&2
  exit 1
fi
az account show --query '{subscription:name, user:user.name}' -o table

log "Building the app"
(cd "$REPO_ROOT" && npm ci && npm run build)

if [ ! -d "$REPO_ROOT/dist" ]; then
  echo "error: build did not produce $REPO_ROOT/dist" >&2
  exit 1
fi

log "Ensuring resource group '$RESOURCE_GROUP' exists in $LOCATION"
if ! az group show --name "$RESOURCE_GROUP" >/dev/null 2>&1; then
  az group create --name "$RESOURCE_GROUP" --location "$LOCATION" --output none
  echo "created resource group '$RESOURCE_GROUP'"
else
  echo "resource group '$RESOURCE_GROUP' already exists"
fi

log "Ensuring static web app '$APP_NAME' exists"
if ! az staticwebapp show --name "$APP_NAME" --resource-group "$RESOURCE_GROUP" >/dev/null 2>&1; then
  az staticwebapp create \
    --name "$APP_NAME" \
    --resource-group "$RESOURCE_GROUP" \
    --location "$LOCATION" \
    --sku "$SKU" \
    --output none
  echo "created static web app '$APP_NAME'"
else
  echo "static web app '$APP_NAME' already exists"
fi

log "Fetching deployment token from the ambient session"
DEPLOYMENT_TOKEN="$(az staticwebapp secrets list \
  --name "$APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --query 'properties.apiKey' -o tsv)"

if [ -z "$DEPLOYMENT_TOKEN" ]; then
  echo "error: could not retrieve a deployment token for '$APP_NAME'." >&2
  exit 1
fi

log "Deploying dist/ to Azure Static Web Apps"
npx --yes @azure/static-web-apps-cli deploy "$REPO_ROOT/dist" \
  --deployment-token "$DEPLOYMENT_TOKEN" \
  --env production

unset DEPLOYMENT_TOKEN

HOSTNAME="$(az staticwebapp show \
  --name "$APP_NAME" \
  --resource-group "$RESOURCE_GROUP" \
  --query 'defaultHostname' -o tsv)"

log "Done"
echo "Live at: https://$HOSTNAME"
