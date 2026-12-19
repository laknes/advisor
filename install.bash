#!/usr/bin/env bash
set -Eeuo pipefail

# Portfolio Advisor production installer for Ubuntu/Debian servers.
# It installs Node.js, PostgreSQL, Nginx, Certbot, configures the database,
# writes production env files, builds the Next.js app, creates a systemd
# service, and optionally provisions HTTPS for a domain.

APP_NAME="portfolio-advisor"
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_USER="${SUDO_USER:-$(id -un)}"
DOMAIN="${DOMAIN:-}"
APP_BASE_URL="${APP_BASE_URL:-}"
LETSENCRYPT_EMAIL="${LETSENCRYPT_EMAIL:-}"
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
ADMIN_NAME="${ADMIN_NAME:-مدیر سیستم}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"
ADMIN_EMAILS="${ADMIN_EMAILS:-}"
PORT="${PORT:-3000}"
PORT_PROVIDED="false"
DATABASE_URL="${DATABASE_URL:-}"
NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-}"
JWT_SECRET="${JWT_SECRET:-}"
OTP_HASH_SECRET="${OTP_HASH_SECRET:-}"
TRUSTED_PROXY_COUNT="${TRUSTED_PROXY_COUNT:-1}"
UPLOAD_DIR="${UPLOAD_DIR:-./uploads}"
DB_NAME="${DB_NAME:-portfolio_advisor}"
DB_USER="${DB_USER:-portfolio_advisor}"
DB_PASS="${DB_PASS:-}"
LOCAL_DB_REUSE="false"
LOCAL_DB_NEW="false"
LOCAL_DB_PORT="5432"
EXISTING_LOCAL_DATABASES=()
EXISTING_LOCAL_ROLES=()
STRIPE_PUBLIC_KEY="${STRIPE_PUBLIC_KEY:-}"
STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-}"
SMTP_HOST="${SMTP_HOST:-}"
SMTP_PORT="${SMTP_PORT:-}"
SMTP_USER="${SMTP_USER:-}"
SMTP_PASS="${SMTP_PASS:-}"
SKIP_SSL="${SKIP_SSL:-false}"
SKIP_NGINX="${SKIP_NGINX:-false}"
SKIP_SWAP="${SKIP_SWAP:-false}"
SWAP_SIZE_MB="${SWAP_SIZE_MB:-2048}"
NODE_MAX_OLD_SPACE_SIZE="${NODE_MAX_OLD_SPACE_SIZE:-1024}"
DB_RETRY_ATTEMPTS="${DB_RETRY_ATTEMPTS:-4}"
NON_INTERACTIVE="${NON_INTERACTIVE:-false}"
MANAGED_POSTGRES="false"
INSTALL_MODE="${INSTALL_MODE:-install}"
NODE_BIN=""
NPM_BIN=""
NPX_BIN=""
NODE_BIN_DIR=""
PREVIOUS_DEPENDENCIES_DIR=""
PREVIOUS_BUILD_DIR=""
PREVIOUS_NGINX_CONFIG_PATH=""
PREVIOUS_NGINX_CONFIG_EXISTS="false"

log() {
  printf '\033[1;35m[install]\033[0m %s\n' "$*"
}

warn() {
  printf '\033[1;33m[warn]\033[0m %s\n' "$*"
}

die() {
  printf '\033[1;31m[error]\033[0m %s\n' "$*" >&2
  exit 1
}

usage() {
  cat <<'EOF'
Usage:
  sudo bash install.bash --domain example.com --email ops@example.com --admin-email admin@example.com
  sudo bash install.bash --update
  sudo bash install.bash --update --database-url "postgresql://user:pass@host/db?sslmode=require"

Options:
  --domain DOMAIN             Domain for Nginx and SSL, e.g. advisor.example.com
  --base-url URL              Public app URL for NEXTAUTH_URL. Auto-derived from domain if omitted
  --email EMAIL               Let's Encrypt email address
  --admin-email EMAIL         Initial admin login email
  --admin-password PASSWORD   Removed for safety; set ADMIN_PASSWORD in the environment or enter it at the prompt
  --admin-name NAME           Initial admin display name. Default: مدیر سیستم
  --admin-emails LIST         Optional comma-separated extra admin emails; admin-email is always included
  --app-dir PATH              App directory. Defaults to directory containing install.bash
  --app-user USER             Linux user that runs the app. Defaults to SUDO_USER/current user
  --port PORT                 Local Next.js port. Default: 3000
  --database-url URL          PostgreSQL DATABASE_URL. Interactive install can also select an existing local database
                             In --update mode, this replaces the configured production database URL
  --nextauth-secret SECRET    Optional existing NextAuth secret. Auto-generated if omitted
  --jwt-secret SECRET         Optional existing JWT secret. Auto-generated if omitted
  --db-name NAME              PostgreSQL database name. Default: portfolio_advisor
  --db-user USER              PostgreSQL app user. Default: portfolio_advisor
  --db-pass PASSWORD          Removed for safety; set DB_PASS in the environment or enter it at the prompt
  --stripe-public-key KEY     Optional Stripe publishable key
  --stripe-secret-key KEY     Optional Stripe secret key
  --smtp-host HOST            Optional SMTP host
  --smtp-port PORT            Optional SMTP port
  --smtp-user USER            Optional SMTP username
  --smtp-pass PASSWORD        Optional SMTP password
  --skip-ssl                  Configure Nginx without Certbot SSL
  --skip-nginx                Do not install/configure Nginx/Certbot
  --skip-swap                 Do not create a temporary low-memory swap file
  --swap-size-mb MB           Swap size to create on low-memory servers. Default: 2048
  --node-memory-mb MB         Node heap size for install/build. Default: 1024
  --non-interactive           Never prompt; fail if required inputs are missing
  --update                    Update an existing install: keep env/database, apply schema changes, rebuild, restart
  -h, --help                  Show this help

Environment overrides:
  DOMAIN, APP_BASE_URL, LETSENCRYPT_EMAIL, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, ADMIN_EMAILS,
  PORT, DATABASE_URL, NEXTAUTH_SECRET, JWT_SECRET, OTP_HASH_SECRET, TRUSTED_PROXY_COUNT, UPLOAD_DIR, DB_NAME, DB_USER, DB_PASS, STRIPE_PUBLIC_KEY, STRIPE_SECRET_KEY,
  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SKIP_SWAP, SWAP_SIZE_MB, NODE_MAX_OLD_SPACE_SIZE, DB_RETRY_ATTEMPTS, INSTALL_MODE
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="${2:?Missing value for --domain}"; shift 2 ;;
    --base-url) APP_BASE_URL="${2:?Missing value for --base-url}"; shift 2 ;;
    --email) LETSENCRYPT_EMAIL="${2:?Missing value for --email}"; shift 2 ;;
    --admin-email) ADMIN_EMAIL="${2:?Missing value for --admin-email}"; shift 2 ;;
    --admin-password) die "Do not pass passwords on the command line. Set ADMIN_PASSWORD in the environment or enter it at the prompt." ;;
    --admin-name) ADMIN_NAME="${2:?Missing value for --admin-name}"; shift 2 ;;
    --admin-emails) ADMIN_EMAILS="${2:?Missing value for --admin-emails}"; shift 2 ;;
    --app-dir) APP_DIR="${2:?Missing value for --app-dir}"; shift 2 ;;
    --app-user) APP_USER="${2:?Missing value for --app-user}"; shift 2 ;;
    --port) PORT="${2:?Missing value for --port}"; PORT_PROVIDED="true"; shift 2 ;;
    --database-url) DATABASE_URL="${2:?Missing value for --database-url}"; shift 2 ;;
    --nextauth-secret) NEXTAUTH_SECRET="${2:?Missing value for --nextauth-secret}"; shift 2 ;;
    --jwt-secret) JWT_SECRET="${2:?Missing value for --jwt-secret}"; shift 2 ;;
    --db-name) DB_NAME="${2:?Missing value for --db-name}"; shift 2 ;;
    --db-user) DB_USER="${2:?Missing value for --db-user}"; shift 2 ;;
    --db-pass) die "Do not pass passwords on the command line. Set DB_PASS in the environment or enter it at the prompt." ;;
    --stripe-public-key) STRIPE_PUBLIC_KEY="${2:?Missing value for --stripe-public-key}"; shift 2 ;;
    --stripe-secret-key) STRIPE_SECRET_KEY="${2:?Missing value for --stripe-secret-key}"; shift 2 ;;
    --smtp-host) SMTP_HOST="${2:?Missing value for --smtp-host}"; shift 2 ;;
    --smtp-port) SMTP_PORT="${2:?Missing value for --smtp-port}"; shift 2 ;;
    --smtp-user) SMTP_USER="${2:?Missing value for --smtp-user}"; shift 2 ;;
    --smtp-pass) SMTP_PASS="${2:?Missing value for --smtp-pass}"; shift 2 ;;
    --skip-ssl) SKIP_SSL="true"; shift ;;
    --skip-nginx) SKIP_NGINX="true"; shift ;;
    --skip-swap) SKIP_SWAP="true"; shift ;;
    --swap-size-mb) SWAP_SIZE_MB="${2:?Missing value for --swap-size-mb}"; shift 2 ;;
    --node-memory-mb) NODE_MAX_OLD_SPACE_SIZE="${2:?Missing value for --node-memory-mb}"; shift 2 ;;
    --non-interactive) NON_INTERACTIVE="true"; shift ;;
    --update) INSTALL_MODE="update"; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1" ;;
  esac
done

DOMAIN="${DOMAIN:-${INSTALL_DOMAIN:-}}"
APP_BASE_URL="${APP_BASE_URL:-${INSTALL_APP_BASE_URL:-}}"
LETSENCRYPT_EMAIL="${LETSENCRYPT_EMAIL:-${INSTALL_EMAIL:-}}"
ADMIN_EMAIL="${ADMIN_EMAIL:-${INSTALL_ADMIN_EMAIL:-}}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-${INSTALL_ADMIN_PASSWORD:-}}"
ADMIN_NAME="${ADMIN_NAME:-${INSTALL_ADMIN_NAME:-مدیر سیستم}}"
ADMIN_EMAILS="${ADMIN_EMAILS:-${INSTALL_ADMIN_EMAILS:-}}"
if [[ "$PORT_PROVIDED" != "true" && -n "${INSTALL_PORT:-}" ]]; then
  PORT="$INSTALL_PORT"
  PORT_PROVIDED="true"
fi
DATABASE_URL="${DATABASE_URL:-${INSTALL_DATABASE_URL:-}}"
NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-${INSTALL_NEXTAUTH_SECRET:-}}"
JWT_SECRET="${JWT_SECRET:-${INSTALL_JWT_SECRET:-}}"
OTP_HASH_SECRET="${OTP_HASH_SECRET:-${INSTALL_OTP_HASH_SECRET:-}}"
TRUSTED_PROXY_COUNT="${TRUSTED_PROXY_COUNT:-${INSTALL_TRUSTED_PROXY_COUNT:-1}}"
DB_NAME="${DB_NAME:-${INSTALL_DB_NAME:-portfolio_advisor}}"
DB_USER="${DB_USER:-${INSTALL_DB_USER:-portfolio_advisor}}"
DB_PASS="${DB_PASS:-${INSTALL_DB_PASS:-}}"
STRIPE_PUBLIC_KEY="${STRIPE_PUBLIC_KEY:-${INSTALL_STRIPE_PUBLIC_KEY:-}}"
STRIPE_SECRET_KEY="${STRIPE_SECRET_KEY:-${INSTALL_STRIPE_SECRET_KEY:-}}"
SMTP_HOST="${SMTP_HOST:-${INSTALL_SMTP_HOST:-}}"
SMTP_PORT="${SMTP_PORT:-${INSTALL_SMTP_PORT:-}}"
SMTP_USER="${SMTP_USER:-${INSTALL_SMTP_USER:-}}"
SMTP_PASS="${SMTP_PASS:-${INSTALL_SMTP_PASS:-}}"
if [[ -n "${INSTALL_SKIP_SWAP:-}" ]]; then
  SKIP_SWAP="$INSTALL_SKIP_SWAP"
fi
if [[ -n "${INSTALL_SWAP_SIZE_MB:-}" ]]; then
  SWAP_SIZE_MB="$INSTALL_SWAP_SIZE_MB"
fi
if [[ -n "${INSTALL_NODE_MEMORY_MB:-}" ]]; then
  NODE_MAX_OLD_SPACE_SIZE="$INSTALL_NODE_MEMORY_MB"
fi
INSTALL_MODE="${INSTALL_MODE:-install}"

load_existing_env_for_update() {
  if [[ "$INSTALL_MODE" != "update" ]]; then
    return
  fi

  if [[ ! -f "$APP_DIR/.env.production" ]]; then
    warn "No existing .env.production found for update mode."
    return
  fi

  local provided_database_url provided_app_base_url provided_nextauth_secret provided_jwt_secret provided_admin_email provided_admin_emails provided_port
  local provided_otp_hash_secret provided_trusted_proxy_count
  local provided_stripe_public_key provided_stripe_secret_key provided_smtp_host provided_smtp_port provided_smtp_user provided_smtp_pass
  provided_database_url="$DATABASE_URL"
  provided_app_base_url="$APP_BASE_URL"
  provided_nextauth_secret="$NEXTAUTH_SECRET"
  provided_jwt_secret="$JWT_SECRET"
  provided_otp_hash_secret="$OTP_HASH_SECRET"
  provided_trusted_proxy_count="$TRUSTED_PROXY_COUNT"
  provided_admin_email="$ADMIN_EMAIL"
  provided_admin_emails="$ADMIN_EMAILS"
  provided_port="$PORT"
  provided_stripe_public_key="$STRIPE_PUBLIC_KEY"
  provided_stripe_secret_key="$STRIPE_SECRET_KEY"
  provided_smtp_host="$SMTP_HOST"
  provided_smtp_port="$SMTP_PORT"
  provided_smtp_user="$SMTP_USER"
  provided_smtp_pass="$SMTP_PASS"

  log "Loading existing production environment for update"
  set +u
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set -u

  local existing_port
  existing_port="${PORT:-}"

  DATABASE_URL="${provided_database_url:-${DATABASE_URL:-${INSTALL_DATABASE_URL:-}}}"
  APP_BASE_URL="${provided_app_base_url:-${APP_BASE_URL:-${NEXTAUTH_URL:-}}}"
  if [[ -z "$DOMAIN" && "$APP_BASE_URL" =~ ^https?:// ]]; then
    DOMAIN="$(printf '%s' "$APP_BASE_URL" | sed -E 's#^https?://([^/:]+).*#\1#')"
  fi
  NEXTAUTH_SECRET="${provided_nextauth_secret:-${NEXTAUTH_SECRET:-}}"
  JWT_SECRET="${provided_jwt_secret:-${JWT_SECRET:-}}"
  OTP_HASH_SECRET="${provided_otp_hash_secret:-${OTP_HASH_SECRET:-}}"
  TRUSTED_PROXY_COUNT="${provided_trusted_proxy_count:-${TRUSTED_PROXY_COUNT:-1}}"
  ADMIN_EMAIL="${provided_admin_email:-${ADMIN_EMAIL:-}}"
  ADMIN_EMAILS="${provided_admin_emails:-${ADMIN_EMAILS:-}}"
  if [[ "$PORT_PROVIDED" == "true" ]]; then
    PORT="${provided_port:-3000}"
  else
    PORT="${existing_port:-${provided_port:-3000}}"
  fi
  STRIPE_PUBLIC_KEY="${provided_stripe_public_key:-${STRIPE_PUBLIC_KEY:-}}"
  STRIPE_SECRET_KEY="${provided_stripe_secret_key:-${STRIPE_SECRET_KEY:-}}"
  SMTP_HOST="${provided_smtp_host:-${SMTP_HOST:-}}"
  SMTP_PORT="${provided_smtp_port:-${SMTP_PORT:-}}"
  SMTP_USER="${provided_smtp_user:-${SMTP_USER:-}}"
  SMTP_PASS="${provided_smtp_pass:-${SMTP_PASS:-}}"
}

require_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    die "Run this installer with sudo/root."
  fi
}

prompt_if_needed() {
  if [[ "$INSTALL_MODE" == "update" ]]; then
    return
  fi

  if [[ "$NON_INTERACTIVE" == "true" ]]; then
    return
  fi

  if [[ -z "$DOMAIN" ]]; then
    read -r -p "Domain for this app (leave empty to skip Nginx domain setup): " DOMAIN
  fi

  if [[ -n "$DOMAIN" && "$SKIP_SSL" != "true" && -z "$LETSENCRYPT_EMAIL" ]]; then
    read -r -p "Email for Let's Encrypt SSL certificates: " LETSENCRYPT_EMAIL
  fi

  if [[ -z "$APP_BASE_URL" ]]; then
    local suggested_base_url
    if [[ -n "$DOMAIN" ]]; then
      if [[ "$SKIP_SSL" == "true" ]]; then
        suggested_base_url="http://${DOMAIN}"
      else
        suggested_base_url="https://${DOMAIN}"
      fi
    else
      local server_ip
      server_ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
      suggested_base_url="http://${server_ip:-SERVER_IP}:${PORT}"
    fi
    read -r -p "Public app URL [${suggested_base_url}]: " input_base_url
    APP_BASE_URL="${input_base_url:-$suggested_base_url}"
  fi

  select_database_source

  if [[ -z "$DATABASE_URL" ]]; then
    if [[ "$LOCAL_DB_NEW" == "true" && "${#EXISTING_LOCAL_DATABASES[@]}" -gt 0 ]]; then
      local suggested_db_name="${DB_NAME}_new"
      local suffix=2
      while local_database_exists "$suggested_db_name"; do
        suggested_db_name="${DB_NAME}_new_${suffix}"
        suffix=$((suffix + 1))
      done
      read -r -p "New local database name [${suggested_db_name}]: " input_db_name
      DB_NAME="${input_db_name:-$suggested_db_name}"
      while local_database_exists "$DB_NAME"; do
        warn "Database '${DB_NAME}' already exists. Choose another name or select it from the reuse menu."
        read -r -p "New local database name: " DB_NAME
      done
    else
      read -r -p "Local database name [${DB_NAME}]: " input_db_name
      DB_NAME="${input_db_name:-$DB_NAME}"
    fi

    if [[ "$LOCAL_DB_NEW" == "true" && "${#EXISTING_LOCAL_ROLES[@]}" -gt 0 ]]; then
      local suggested_db_user="${DB_USER}_new"
      local user_suffix=2
      while local_role_exists "$suggested_db_user"; do
        suggested_db_user="${DB_USER}_new_${user_suffix}"
        user_suffix=$((user_suffix + 1))
      done
      read -r -p "New local database username [${suggested_db_user}]: " input_db_user
      DB_USER="${input_db_user:-$suggested_db_user}"
      while local_role_exists "$DB_USER"; do
        warn "Database role '${DB_USER}' already exists. Choose another username or reuse its database."
        read -r -p "New local database username: " DB_USER
      done
    else
      read -r -p "Local database user [${DB_USER}]: " input_db_user
      DB_USER="${input_db_user:-$DB_USER}"
    fi

    if [[ -z "$DB_PASS" ]]; then
      read -r -s -p "Local database password (leave empty to auto-generate): " input_db_pass
      printf '\n'
      DB_PASS="${input_db_pass:-}"
    fi
  fi

  if [[ -z "$ADMIN_EMAIL" ]]; then
    read -r -p "Admin login email: " ADMIN_EMAIL
  fi

  if [[ "$ADMIN_NAME" == "مدیر سیستم" ]]; then
    read -r -p "Admin display name [مدیر سیستم]: " input_admin_name
    ADMIN_NAME="${input_admin_name:-$ADMIN_NAME}"
  fi

  if [[ -z "$ADMIN_EMAILS" ]]; then
    read -r -p "Extra admin email allowlist, comma-separated (optional): " input_admins
    ADMIN_EMAILS="${input_admins:-}"
  fi

  while [[ -z "$ADMIN_PASSWORD" ]]; do
    read -r -s -p "Admin login password (min 8 chars): " first_password
    printf '\n'
    read -r -s -p "Confirm admin password: " second_password
    printf '\n'

    if [[ "$first_password" != "$second_password" ]]; then
      warn "Passwords do not match. Try again."
      continue
    fi

    if [[ "${#first_password}" -lt 8 ]]; then
      warn "Password must be at least 8 characters."
      continue
    fi

    ADMIN_PASSWORD="$first_password"
  done

  if [[ -z "$STRIPE_PUBLIC_KEY" ]]; then
    read -r -p "Stripe publishable key (optional): " STRIPE_PUBLIC_KEY
  fi

  if [[ -z "$STRIPE_SECRET_KEY" ]]; then
    read -r -s -p "Stripe secret key (optional): " STRIPE_SECRET_KEY
    printf '\n'
  fi

  if [[ -z "$SMTP_HOST" ]]; then
    read -r -p "SMTP host (optional): " SMTP_HOST
  fi

  if [[ -n "$SMTP_HOST" && -z "$SMTP_PORT" ]]; then
    read -r -p "SMTP port [587]: " input_smtp_port
    SMTP_PORT="${input_smtp_port:-587}"
  fi

  if [[ -n "$SMTP_HOST" && -z "$SMTP_USER" ]]; then
    read -r -p "SMTP username (optional): " SMTP_USER
  fi

  if [[ -n "$SMTP_HOST" && -z "$SMTP_PASS" ]]; then
    read -r -s -p "SMTP password (optional): " SMTP_PASS
    printf '\n'
  fi
}

discover_existing_local_databases() {
  EXISTING_LOCAL_DATABASES=()
  EXISTING_LOCAL_ROLES=()
  command -v psql >/dev/null 2>&1 || return 0
  if ! sudo -u postgres psql -X -A -t -d postgres -c 'SELECT 1' >/dev/null 2>&1; then
    if command -v pg_lsclusters >/dev/null 2>&1 && [[ -n "$(pg_lsclusters --no-header 2>/dev/null || true)" ]]; then
      systemctl start postgresql >/dev/null 2>&1 || return 0
    else
      return 0
    fi
  fi
  sudo -u postgres psql -X -A -t -d postgres -c 'SELECT 1' >/dev/null 2>&1 || return 0

  local database_names discovered_port
  database_names="$(sudo -u postgres psql -X -A -t -d postgres -c "SELECT datname FROM pg_database WHERE datallowconn AND NOT datistemplate AND datname <> 'postgres' ORDER BY datname;")" || return 0
  while IFS= read -r database_name; do
    [[ -n "$database_name" ]] && EXISTING_LOCAL_DATABASES+=("$database_name")
  done <<< "$database_names"

  local role_names
  role_names="$(sudo -u postgres psql -X -A -t -d postgres -c "SELECT rolname FROM pg_roles WHERE rolcanlogin AND rolname <> 'postgres' AND rolname NOT LIKE 'pg_%' ORDER BY rolname;")" || return 0
  while IFS= read -r role_name; do
    [[ -n "$role_name" ]] && EXISTING_LOCAL_ROLES+=("$role_name")
  done <<< "$role_names"

  discovered_port="$(sudo -u postgres psql -X -A -t -d postgres -c 'SHOW port' 2>/dev/null | tr -d '[:space:]' || true)"
  if [[ "$discovered_port" =~ ^[0-9]+$ ]]; then
    LOCAL_DB_PORT="$discovered_port"
  fi
}

local_database_exists() {
  local candidate="$1"
  local database_name
  for database_name in "${EXISTING_LOCAL_DATABASES[@]}"; do
    [[ "$database_name" == "$candidate" ]] && return 0
  done
  return 1
}

local_role_exists() {
  local candidate="$1"
  local role_name
  for role_name in "${EXISTING_LOCAL_ROLES[@]}"; do
    [[ "$role_name" == "$candidate" ]] && return 0
  done
  return 1
}

select_database_source() {
  [[ -n "$DATABASE_URL" ]] && return 0

  discover_existing_local_databases
  if [[ "${#EXISTING_LOCAL_DATABASES[@]}" -gt 0 ]]; then
    printf '\nExisting local PostgreSQL databases:\n'
    local index=1
    for database_name in "${EXISTING_LOCAL_DATABASES[@]}"; do
      printf '  %s) Reuse %s\n' "$index" "$database_name"
      index=$((index + 1))
    done
    printf '  n) Create a new local database\n'
    printf '  e) Use an external PostgreSQL URL\n'
    read -r -p "Select database [n]: " database_choice
    database_choice="${database_choice:-n}"

    if [[ "$database_choice" =~ ^[0-9]+$ ]] && (( database_choice >= 1 && database_choice <= ${#EXISTING_LOCAL_DATABASES[@]} )); then
      DB_NAME="${EXISTING_LOCAL_DATABASES[$((database_choice - 1))]}"
      read -r -p "Database username [${DB_USER}]: " input_db_user
      DB_USER="${input_db_user:-$DB_USER}"
      while [[ -z "$DB_PASS" ]]; do
        read -r -s -p "Password for ${DB_USER}: " DB_PASS
        printf '\n'
        [[ -n "$DB_PASS" ]] || warn "A password is required to verify access to the selected database."
      done

      if ! PGPASSWORD="$DB_PASS" psql -X -h 127.0.0.1 -p "$LOCAL_DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -Atqc 'SELECT current_database()' >/dev/null; then
        die "Could not connect to selected local database '${DB_NAME}' with the supplied username/password. No schema changes were made."
      fi

      local encoded_user encoded_password encoded_database
      encoded_user="$(url_encode "$DB_USER")"
      encoded_password="$(url_encode "$DB_PASS")"
      encoded_database="$(url_encode "$DB_NAME")"
      DATABASE_URL="postgresql://${encoded_user}:${encoded_password}@127.0.0.1:${LOCAL_DB_PORT}/${encoded_database}"
      LOCAL_DB_REUSE="true"
      MANAGED_POSTGRES="true"
      log "Verified access to existing local database '${DB_NAME}' as '${DB_USER}'"
      return 0
    fi

    case "$database_choice" in
      n|N) LOCAL_DB_NEW="true"; return 0 ;;
      e|E)
        read -r -p "PostgreSQL DATABASE_URL: " DATABASE_URL
        [[ -n "$DATABASE_URL" ]] || die "A PostgreSQL URL is required for external database mode."
        return 0
        ;;
      *) die "Choose a listed database number, n for a new database, or e for an external database." ;;
    esac
  fi

  printf '\nNo existing local PostgreSQL databases were detected.\n'
  read -r -p "Use external PostgreSQL DATABASE_URL? [y/N]: " use_external_database
  if [[ "$use_external_database" =~ ^[Yy]$ ]]; then
    read -r -p "PostgreSQL DATABASE_URL: " DATABASE_URL
    [[ -n "$DATABASE_URL" ]] || die "A PostgreSQL URL is required for external database mode."
  fi
}

validate_inputs() {
  if [[ "$INSTALL_MODE" != "install" && "$INSTALL_MODE" != "update" ]]; then
    die "INSTALL_MODE must be either install or update."
  fi

  if [[ ! "$SWAP_SIZE_MB" =~ ^[0-9]+$ || "$SWAP_SIZE_MB" -lt 512 ]]; then
    die "SWAP_SIZE_MB must be a number greater than or equal to 512."
  fi

  if [[ ! "$NODE_MAX_OLD_SPACE_SIZE" =~ ^[0-9]+$ || "$NODE_MAX_OLD_SPACE_SIZE" -lt 256 ]]; then
    die "NODE_MAX_OLD_SPACE_SIZE must be a number greater than or equal to 256."
  fi

  if [[ ! "$TRUSTED_PROXY_COUNT" =~ ^[0-9]+$ || "$TRUSTED_PROXY_COUNT" -lt 1 ]]; then
    die "TRUSTED_PROXY_COUNT must be an integer greater than or equal to 1."
  fi
  if [[ "$UPLOAD_DIR" == *$'\n'* || "$UPLOAD_DIR" == *$'\r'* ]]; then
    die "UPLOAD_DIR must be a single path."
  fi

  [[ -d "$APP_DIR" ]] || die "App directory does not exist: $APP_DIR"
  [[ -f "$APP_DIR/package.json" ]] || die "package.json not found in $APP_DIR"
  [[ -f "$APP_DIR/prisma/schema.prisma" ]] || die "prisma/schema.prisma not found in $APP_DIR"

  if [[ "$INSTALL_MODE" == "update" ]]; then
    if [[ -z "$DATABASE_URL" ]]; then
      die "Update mode needs an existing ${APP_DIR}/.env.production with DATABASE_URL, or pass --database-url."
    fi
    if [[ -n "$DATABASE_URL" && ! "$DATABASE_URL" =~ ^postgres(ql)?:// ]]; then
      die "DATABASE_URL must be a PostgreSQL URL starting with postgresql:// or postgres://."
    fi
    return
  fi

  if [[ "$NON_INTERACTIVE" == "true" && "$SKIP_NGINX" != "true" && -z "$DOMAIN" ]]; then
    die "--domain is required in --non-interactive mode unless --skip-nginx is set."
  fi

  if [[ -n "$DOMAIN" && "$SKIP_SSL" != "true" && -z "$LETSENCRYPT_EMAIL" ]]; then
    die "--email is required when SSL is enabled."
  fi

  if [[ -z "$ADMIN_EMAIL" ]]; then
    die "Admin email is required. Use --admin-email or INSTALL_ADMIN_EMAIL."
  fi

  if [[ -z "$ADMIN_PASSWORD" || "${#ADMIN_PASSWORD}" -lt 8 ]]; then
    die "Admin password is required and must be at least 8 characters. Use --admin-password or INSTALL_ADMIN_PASSWORD."
  fi

  if [[ -n "$APP_BASE_URL" && ! "$APP_BASE_URL" =~ ^https?:// ]]; then
    die "Base URL must start with http:// or https://."
  fi

  if [[ -n "$DATABASE_URL" && ! "$DATABASE_URL" =~ ^postgres(ql)?:// ]]; then
    die "DATABASE_URL must be a PostgreSQL URL starting with postgresql:// or postgres://."
  fi
}

random_secret() {
  openssl rand -base64 48 | tr -d '\n'
}

random_db_password() {
  openssl rand -base64 30 | tr -dc 'A-Za-z0-9' | head -c 28
}

url_encode() {
  python3 -c 'import sys; from urllib.parse import quote; print(quote(sys.argv[1], safe=""))' "$1"
}

shell_quote() {
  node -e "const s = process.argv[1] || ''; process.stdout.write(\"'\" + s.replace(/'/g, \"'\\\\''\") + \"'\");" "$1"
}

dotenv_quote() {
  node -e "const s = process.argv[1] || ''; process.stdout.write(JSON.stringify(s));" "$1"
}

run_database_command() {
  local attempt=1
  local delay_seconds

  until "$@"; do
    if [[ "$attempt" -ge "$DB_RETRY_ATTEMPTS" ]]; then
      return 1
    fi

    delay_seconds=$((attempt * 5))
    warn "Database command failed; retrying in ${delay_seconds}s (${attempt}/${DB_RETRY_ATTEMPTS})"
    sleep "$delay_seconds"
    attempt=$((attempt + 1))
  done
}

install_system_packages() {
  log "Installing system packages"
  apt-get update
  apt-get install -y ca-certificates curl gnupg openssl build-essential

  if [[ -z "$DATABASE_URL" ]]; then
    apt-get install -y postgresql postgresql-contrib
  else
    log "Using external DATABASE_URL; skipping local PostgreSQL package installation"
  fi

  if [[ "$SKIP_NGINX" != "true" ]]; then
    apt-get install -y nginx certbot python3-certbot-nginx
  fi
}

install_nodejs() {
  if command -v node >/dev/null 2>&1; then
    local version major minor
    version="$(node -v | sed 's/^v//')"
    major="$(printf '%s' "$version" | cut -d. -f1)"
    minor="$(printf '%s' "$version" | cut -d. -f2)"
    if [[ "$major" -gt 20 || ( "$major" -eq 20 && "$minor" -ge 9 ) ]]; then
      log "Node.js $(node -v) already installed"
      resolve_node_tools
      return
    fi
  fi

  log "Installing Node.js 20 LTS"
  install -d -m 0755 /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
    | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" \
    > /etc/apt/sources.list.d/nodesource.list
  apt-get update
  apt-get install -y nodejs
  resolve_node_tools
}

resolve_node_tools() {
  NODE_BIN="$(command -v node || true)"
  NPM_BIN="$(command -v npm || true)"
  NPX_BIN="$(command -v npx || true)"

  if [[ -z "$NODE_BIN" || -z "$NPM_BIN" || -z "$NPX_BIN" ]]; then
    die "Node.js, npm, or npx was not found on PATH after installation."
  fi

  NODE_BIN_DIR="$(dirname "$NODE_BIN")"

  local version major minor
  version="$("$NODE_BIN" -v | sed 's/^v//')"
  major="$(printf '%s' "$version" | cut -d. -f1)"
  minor="$(printf '%s' "$version" | cut -d. -f2)"
  if [[ "$major" -lt 20 || ( "$major" -eq 20 && "$minor" -lt 9 ) ]]; then
    die "Node.js >=20.9.0 is required. Current version is v${version} at ${NODE_BIN}."
  fi

  log "Using Node $("$NODE_BIN" -v) from ${NODE_BIN}"
  log "Using npm $("$NPM_BIN" -v) from ${NPM_BIN}"
}

memory_mb() {
  awk '/MemTotal/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || printf '0'
}

swap_mb() {
  awk '/SwapTotal/ { printf "%d", $2 / 1024 }' /proc/meminfo 2>/dev/null || printf '0'
}

ensure_swap() {
  if [[ "$SKIP_SWAP" == "true" ]]; then
    warn "Skipping swap configuration"
    return
  fi

  if [[ ! -r /proc/meminfo ]]; then
    warn "Cannot inspect system memory; skipping swap configuration"
    return
  fi

  local total_memory total_swap
  total_memory="$(memory_mb)"
  total_swap="$(swap_mb)"

  if [[ "$total_memory" -ge 2048 || "$total_swap" -gt 0 ]]; then
    log "Memory check: ${total_memory}MB RAM, ${total_swap}MB swap"
    return
  fi

  if [[ -e /swapfile ]]; then
    warn "/swapfile already exists but swap is not active; run 'swapon /swapfile' manually if appropriate."
    return
  fi

  log "Low-memory server detected (${total_memory}MB RAM). Creating ${SWAP_SIZE_MB}MB swap file for dependency install/build"
  if command -v fallocate >/dev/null 2>&1; then
    fallocate -l "${SWAP_SIZE_MB}M" /swapfile || dd if=/dev/zero of=/swapfile bs=1M count="$SWAP_SIZE_MB" status=progress
  else
    dd if=/dev/zero of=/swapfile bs=1M count="$SWAP_SIZE_MB" status=progress
  fi

  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile

  if ! grep -qE '^[^#[:space:]]+[[:space:]]+none[[:space:]]+swap[[:space:]]+' /etc/fstab; then
    printf '/swapfile none swap sw 0 0\n' >> /etc/fstab
  fi
}

setup_postgres() {
  if [[ "$LOCAL_DB_REUSE" == "true" ]]; then
    log "Reusing the selected local PostgreSQL database without changing its database role or password"
    MANAGED_POSTGRES="true"
    systemctl enable --now postgresql
    return
  fi

  if [[ -n "$DATABASE_URL" ]]; then
    log "Using provided DATABASE_URL; skipping local PostgreSQL setup"
    return
  fi

  log "Configuring PostgreSQL database"
  MANAGED_POSTGRES="true"
  systemctl enable --now postgresql

  if [[ ! "$DB_NAME" =~ ^[A-Za-z_][A-Za-z0-9_-]{0,62}$ ]]; then
    die "Local database names must start with a letter or underscore and contain only letters, numbers, underscores, or hyphens (up to 63 characters)."
  fi
  if [[ ! "$DB_USER" =~ ^[A-Za-z_][A-Za-z0-9_-]{0,62}$ ]]; then
    die "Local database usernames must start with a letter or underscore and contain only letters, numbers, underscores, or hyphens (up to 63 characters)."
  fi

  local database_exists role_exists
  database_exists="$(sudo -u postgres psql -X -A -t -d postgres -c "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}' LIMIT 1;")"
  if [[ "$database_exists" == "1" ]]; then
    die "Local database '${DB_NAME}' already exists. Select it from the reuse menu or choose a different name; existing databases are never reused implicitly."
  fi

  role_exists="$(sudo -u postgres psql -X -A -t -d postgres -c "SELECT 1 FROM pg_roles WHERE rolname = '${DB_USER}' LIMIT 1;")"
  if [[ "$role_exists" == "1" ]]; then
    die "Local role '${DB_USER}' already exists. To protect existing projects, choose its database from the reuse menu or choose a new username; existing role passwords are never reset implicitly."
  fi

  if [[ -z "$DB_PASS" ]]; then
    DB_PASS="$(random_db_password)"
  fi

  local escaped_pass
  escaped_pass="${DB_PASS//\'/\'\'}"

  sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE "${DB_USER}" LOGIN PASSWORD '${escaped_pass}';
  END IF;
END
\$\$;

SELECT 'CREATE DATABASE "${DB_NAME}" OWNER "${DB_USER}"'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${DB_NAME}')\gexec
GRANT ALL PRIVILEGES ON DATABASE "${DB_NAME}" TO "${DB_USER}";
SQL
}

write_env_files() {
  log "Writing application and Prisma environment files"

  local base_url
  if [[ -n "$APP_BASE_URL" ]]; then
    base_url="$APP_BASE_URL"
  elif [[ -n "$DOMAIN" ]]; then
    if [[ "$SKIP_SSL" == "true" ]]; then
      base_url="http://${DOMAIN}"
    else
      base_url="https://${DOMAIN}"
    fi
  else
    base_url="http://localhost:${PORT}"
  fi

  local nextauth_secret jwt_secret otp_hash_secret database_url effective_admin_emails
  nextauth_secret="${NEXTAUTH_SECRET:-$(random_secret)}"
  jwt_secret="${JWT_SECRET:-$(random_secret)}"
  otp_hash_secret="${OTP_HASH_SECRET:-$(random_secret)}"
  NEXTAUTH_SECRET="$nextauth_secret"
  JWT_SECRET="$jwt_secret"
  OTP_HASH_SECRET="$otp_hash_secret"
  if [[ -n "$DATABASE_URL" ]]; then
    database_url="$DATABASE_URL"
  else
    local db_user_encoded db_pass_encoded db_name_encoded
    db_user_encoded="$(url_encode "$DB_USER")"
    db_pass_encoded="$(url_encode "$DB_PASS")"
    db_name_encoded="$(url_encode "$DB_NAME")"
    database_url="postgresql://${db_user_encoded}:${db_pass_encoded}@localhost:5432/${db_name_encoded}"
    DATABASE_URL="$database_url"
  fi
  if [[ -n "$ADMIN_EMAILS" ]]; then
    effective_admin_emails="${ADMIN_EMAIL},${ADMIN_EMAILS}"
  else
    effective_admin_emails="${ADMIN_EMAIL}"
  fi

  local database_url_q database_url_dotenv_q base_url_q nextauth_secret_q jwt_secret_q otp_hash_secret_q upload_dir_q admin_email_q admin_emails_q api_url_q
  local stripe_public_key_q stripe_secret_key_q smtp_host_q smtp_port_q smtp_user_q smtp_pass_q
  database_url_q="$(shell_quote "$database_url")"
  database_url_dotenv_q="$(dotenv_quote "$database_url")"
  base_url_q="$(shell_quote "$base_url")"
  nextauth_secret_q="$(shell_quote "$nextauth_secret")"
  jwt_secret_q="$(shell_quote "$jwt_secret")"
  otp_hash_secret_q="$(shell_quote "$otp_hash_secret")"
  upload_dir_q="$(shell_quote "$UPLOAD_DIR")"
  admin_email_q="$(shell_quote "$ADMIN_EMAIL")"
  admin_emails_q="$(shell_quote "$effective_admin_emails")"
  api_url_q="$(shell_quote "${base_url}/api")"
  stripe_public_key_q="$(shell_quote "$STRIPE_PUBLIC_KEY")"
  stripe_secret_key_q="$(shell_quote "$STRIPE_SECRET_KEY")"
  smtp_host_q="$(shell_quote "$SMTP_HOST")"
  smtp_port_q="$(shell_quote "$SMTP_PORT")"
  smtp_user_q="$(shell_quote "$SMTP_USER")"
  smtp_pass_q="$(shell_quote "$SMTP_PASS")"

  umask 077
  cat > "${APP_DIR}/.env.production" <<EOF
DATABASE_URL=${database_url_q}
NEXTAUTH_URL=${base_url_q}
NEXTAUTH_SECRET=${nextauth_secret_q}
JWT_SECRET=${jwt_secret_q}
JWT_EXPIRY=12h
OTP_HASH_SECRET=${otp_hash_secret_q}
TRUSTED_PROXY_COUNT=${TRUSTED_PROXY_COUNT}
UPLOAD_DIR=${upload_dir_q}
ADMIN_EMAIL=${admin_email_q}
ADMIN_EMAILS=${admin_emails_q}
NEXT_PUBLIC_API_URL=${api_url_q}
NODE_ENV=production
PORT=${PORT}

STRIPE_PUBLIC_KEY=${stripe_public_key_q}
STRIPE_SECRET_KEY=${stripe_secret_key_q}
SMTP_HOST=${smtp_host_q}
SMTP_PORT=${smtp_port_q}
SMTP_USER=${smtp_user_q}
SMTP_PASS=${smtp_pass_q}
EOF

  cp "${APP_DIR}/.env.production" "${APP_DIR}/.env.local"

  install -d -m 0755 "${APP_DIR}/prisma"
  cat > "${APP_DIR}/prisma/.env" <<EOF
# Used by Prisma CLI, Prisma VS Code extension, and generated client tooling.
# Keep this in sync with the application DATABASE_URL.
DATABASE_URL=${database_url_dotenv_q}
EOF

  chown "${APP_USER}:${APP_USER}" \
    "${APP_DIR}/.env.production" \
    "${APP_DIR}/.env.local" \
    "${APP_DIR}/prisma/.env" || true
  chmod 0600 "${APP_DIR}/.env.production" "${APP_DIR}/.env.local" "${APP_DIR}/prisma/.env"
  local upload_path
  if [[ "$UPLOAD_DIR" == /* ]]; then upload_path="$UPLOAD_DIR"; else upload_path="${APP_DIR}/${UPLOAD_DIR#./}"; fi
  install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$upload_path/site" "$upload_path/analyses"
}

install_app_dependencies() {
  log "Installing Node dependencies"
  cd "$APP_DIR"
  resolve_node_tools

  local dependency_stage previous_dependencies
  dependency_stage="${APP_DIR}/node_modules.update-$$"
  previous_dependencies="${APP_DIR}/node_modules.previous-$$"
  rm -rf "$dependency_stage" "$previous_dependencies"
  install -d -o "$APP_USER" -g "$APP_USER" "$dependency_stage"
  cp -a "${APP_DIR}"/package*.json "$dependency_stage/"
  if [[ -f "${APP_DIR}/.npmrc" ]]; then
    cp -a "${APP_DIR}/.npmrc" "$dependency_stage/.npmrc"
  fi

  local npm_status
  local npm_env=(
    "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
    "NODE_OPTIONS=--max-old-space-size=${NODE_MAX_OLD_SPACE_SIZE}"
    "npm_config_jobs=1"
    "npm_config_audit=false"
    "npm_config_fund=false"
    "npm_config_progress=false"
    "npm_config_optional=true"
  )

  set +e
  if [[ -f package-lock.json ]]; then
    sudo -u "$APP_USER" env "${npm_env[@]}" "$NPM_BIN" --prefix "$dependency_stage" ci --include=optional --no-audit --no-fund --progress=false
    npm_status=$?
  else
    sudo -u "$APP_USER" env "${npm_env[@]}" "$NPM_BIN" --prefix "$dependency_stage" install --include=optional --no-audit --no-fund --progress=false
    npm_status=$?
  fi
  set -e

  if [[ "$npm_status" -eq 137 ]]; then
    die "npm was killed by the OS, usually because the server ran out of RAM. Re-run with --swap-size-mb 4096 or use a server with more memory."
  elif [[ "$npm_status" -ne 0 ]]; then
    die "npm dependency installation failed with exit code ${npm_status}."
  fi

  [[ -d "${dependency_stage}/node_modules" ]] || die "npm completed without creating staged dependencies at ${dependency_stage}/node_modules."

  if [[ -d "${APP_DIR}/node_modules" ]]; then
    mv "${APP_DIR}/node_modules" "$previous_dependencies"
    PREVIOUS_DEPENDENCIES_DIR="$previous_dependencies"
  fi
  mv "${dependency_stage}/node_modules" "${APP_DIR}/node_modules"
  rm -rf "$dependency_stage"
}

test_database_connection() {
  log "Testing PostgreSQL connection from Prisma"
  cd "$APP_DIR"
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set +a

  resolve_node_tools
  if printf 'SELECT 1;\n' | sudo -u "$APP_USER" env "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" "$NPX_BIN" prisma db execute --stdin --schema prisma/schema.prisma >/dev/null; then
    log "Database connection verified"
  else
    die "Database connection failed. Check Neon status, outbound TCP access to port 5432, DATABASE_URL SSL parameters, and database credentials."
  fi
}

backup_selected_local_database() {
  [[ "$LOCAL_DB_REUSE" == "true" ]] || return 0

  local backup_dir database_file backup_file
  backup_dir="/var/backups/${APP_NAME}/postgresql"
  database_file="$(url_encode "$DB_NAME")"
  backup_file="${backup_dir}/${database_file}-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
  install -d -m 0700 "$backup_dir"
  umask 077

  log "Backing up selected local database before applying schema changes"
  if ! PGPASSWORD="$DB_PASS" pg_dump \
    --host 127.0.0.1 \
    --port "$LOCAL_DB_PORT" \
    --username "$DB_USER" \
    --format custom \
    --file "$backup_file" \
    "$DB_NAME"; then
    rm -f "$backup_file"
    die "Could not back up selected database '${DB_NAME}'. Schema changes were not applied."
  fi
  chmod 0600 "$backup_file"
  log "Database backup saved to ${backup_file}"
}

setup_prisma() {
  log "Validating Prisma schema, generating client, and applying schema"
  cd "$APP_DIR"
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set +a

  resolve_node_tools
  sudo -u "$APP_USER" env "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" "$NPX_BIN" prisma validate
  sudo -u "$APP_USER" env "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" "$NPX_BIN" prisma generate
  test_database_connection
  backup_selected_local_database

  if [[ "$INSTALL_MODE" == "update" ]]; then
    log "Update mode: existing database detected from DATABASE_URL; applying schema changes only"
    run_database_command sudo -u "$APP_USER" env "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" "$NPX_BIN" prisma db push || die "Unable to apply the Prisma schema after ${DB_RETRY_ATTEMPTS} attempts."
  else
    log "Install mode: synchronizing full Prisma schema"
    run_database_command sudo -u "$APP_USER" env "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" "$NPX_BIN" prisma db push || die "Unable to apply the Prisma schema after ${DB_RETRY_ATTEMPTS} attempts."
  fi
}

seed_production_data() {
  resolve_node_tools
  if [[ "$LOCAL_DB_REUSE" == "true" || ( "$INSTALL_MODE" == "update" && -z "$ADMIN_PASSWORD" ) ]]; then
    warn "Existing database selected or update mode: preserving existing admin users while seeding baseline data and contact settings."
    log "Seeding baseline markets, plans, and contact/support settings"
    cd "$APP_DIR"
    set -a
    # shellcheck disable=SC1091
    source "$APP_DIR/.env.production"
    set +a

    run_database_command sudo -u "$APP_USER" env \
      "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
      INSTALL_SKIP_ADMIN_SEED="true" \
      DATABASE_URL="$DATABASE_URL" \
      "$NODE_BIN" scripts/seed-production.mjs || die "Production seed failed after ${DB_RETRY_ATTEMPTS} database connection attempts."
    return
  fi

  log "Creating production admin user, baseline database data, and contact/support settings"
  cd "$APP_DIR"
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set +a

  run_database_command sudo -u "$APP_USER" env \
    "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    INSTALL_ADMIN_EMAIL="$ADMIN_EMAIL" \
    INSTALL_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    INSTALL_ADMIN_NAME="$ADMIN_NAME" \
    DATABASE_URL="$DATABASE_URL" \
    "$NODE_BIN" scripts/seed-production.mjs || die "Production seed failed after ${DB_RETRY_ATTEMPTS} database connection attempts."
}

build_app() {
  log "Building Next.js app"
  cd "$APP_DIR"
  set -a
  # shellcheck disable=SC1091
  source "$APP_DIR/.env.production"
  set +a
  resolve_node_tools
  local staging_dir previous_static_dir
  staging_dir="${APP_DIR}/.next-build-$$"
  previous_static_dir="$(mktemp -d)"

  rm -rf "$staging_dir"
  if [[ -d "${APP_DIR}/.next/static" ]]; then
    cp -a "${APP_DIR}/.next/static/." "$previous_static_dir/"
  fi

  sudo -u "$APP_USER" env \
    "PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    "NODE_OPTIONS=--max-old-space-size=${NODE_MAX_OLD_SPACE_SIZE}" \
    "NEXT_BUILD_DIST_DIR=${staging_dir}" \
    "$NPM_BIN" run build

  mkdir -p "${staging_dir}/static"
  cp -an "${previous_static_dir}/." "${staging_dir}/static/" || true
  PREVIOUS_BUILD_DIR="${APP_DIR}/.next.previous"
  rm -rf "$PREVIOUS_BUILD_DIR"
  if [[ -d "${APP_DIR}/.next" ]]; then
    mv "${APP_DIR}/.next" "$PREVIOUS_BUILD_DIR"
  fi
  mv "$staging_dir" "${APP_DIR}/.next"
  rm -rf "$previous_static_dir"
}

rollback_update() {
  warn "The updated app did not pass its local health check; restoring the previous release"
  systemctl stop "${APP_NAME}.service" || true

  if [[ -n "$PREVIOUS_BUILD_DIR" && -d "$PREVIOUS_BUILD_DIR" ]]; then
    rm -rf "${APP_DIR}/.next.failed"
    [[ ! -d "${APP_DIR}/.next" ]] || mv "${APP_DIR}/.next" "${APP_DIR}/.next.failed"
    mv "$PREVIOUS_BUILD_DIR" "${APP_DIR}/.next"
  fi

  if [[ -n "$PREVIOUS_DEPENDENCIES_DIR" && -d "$PREVIOUS_DEPENDENCIES_DIR" ]]; then
    rm -rf "${APP_DIR}/node_modules.failed"
    [[ ! -d "${APP_DIR}/node_modules" ]] || mv "${APP_DIR}/node_modules" "${APP_DIR}/node_modules.failed"
    mv "$PREVIOUS_DEPENDENCIES_DIR" "${APP_DIR}/node_modules"
  fi

  if [[ -n "$PREVIOUS_NGINX_CONFIG_PATH" ]]; then
    local nginx_site="/etc/nginx/sites-available/${APP_NAME}"
    if [[ "$PREVIOUS_NGINX_CONFIG_EXISTS" == "true" ]]; then
      cp -a "$PREVIOUS_NGINX_CONFIG_PATH" "$nginx_site"
    else
      rm -f "$nginx_site" "/etc/nginx/sites-enabled/${APP_NAME}"
    fi
    if nginx -t; then
      systemctl reload nginx || true
    fi
  fi

  systemctl start "${APP_NAME}.service" || true
  rm -rf "${APP_DIR}/.next.failed" "${APP_DIR}/node_modules.failed"
}

finalize_update() {
  [[ -z "$PREVIOUS_BUILD_DIR" ]] || rm -rf "$PREVIOUS_BUILD_DIR"
  [[ -z "$PREVIOUS_DEPENDENCIES_DIR" ]] || rm -rf "$PREVIOUS_DEPENDENCIES_DIR"
  [[ -z "$PREVIOUS_NGINX_CONFIG_PATH" ]] || rm -f "$PREVIOUS_NGINX_CONFIG_PATH"
}

create_systemd_service() {
  log "Creating systemd service"
  resolve_node_tools
  local after_units="network.target"
  local wants_units=""
  if [[ "$MANAGED_POSTGRES" == "true" ]]; then
    after_units="network.target postgresql.service"
    wants_units="Wants=postgresql.service"
  fi

  cat > "/etc/systemd/system/${APP_NAME}.service" <<EOF
[Unit]
Description=Portfolio Advisor Next.js app
After=${after_units}
${wants_units}

[Service]
Type=simple
User=${APP_USER}
Group=${APP_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env.production
Environment=PATH=${NODE_BIN_DIR}:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=${NPM_BIN} run start -- -p ${PORT}
Restart=always
RestartSec=5
KillSignal=SIGINT
TimeoutStopSec=30

[Install]
WantedBy=multi-user.target
EOF

  systemctl daemon-reload
  systemctl enable "${APP_NAME}"
  systemctl restart "${APP_NAME}"
}

restart_existing_service() {
  if systemctl cat "${APP_NAME}.service" >/dev/null 2>&1; then
    log "Refreshing and restarting existing systemd service"
    systemctl stop "${APP_NAME}.service"
    create_systemd_service
  else
    warn "Systemd service ${APP_NAME}.service was not found; creating it"
    create_systemd_service
  fi
}

configure_nginx() {
  if [[ "$SKIP_NGINX" == "true" || -z "$DOMAIN" ]]; then
    warn "Skipping Nginx configuration"
    return
  fi

  local server_names
  server_names="$DOMAIN"
  if [[ "$DOMAIN" != www.* ]]; then
    server_names="${DOMAIN} www.${DOMAIN}"
  fi

  log "Configuring Nginx reverse proxy for ${server_names}"
  local nginx_site="/etc/nginx/sites-available/${APP_NAME}"
  local certificate_dir="/etc/letsencrypt/live/${DOMAIN}"
  local use_existing_ssl="false"
  if [[ "$INSTALL_MODE" == "update" && -z "$PREVIOUS_NGINX_CONFIG_PATH" ]]; then
    PREVIOUS_NGINX_CONFIG_PATH="${APP_DIR}/.nginx-${APP_NAME}.previous-$$"
    if [[ -f "$nginx_site" ]]; then
      cp -a "$nginx_site" "$PREVIOUS_NGINX_CONFIG_PATH"
      PREVIOUS_NGINX_CONFIG_EXISTS="true"
    fi
  fi
  if [[ "$SKIP_SSL" == "true" && -s "${certificate_dir}/fullchain.pem" && -s "${certificate_dir}/privkey.pem" ]]; then
    use_existing_ssl="true"
    log "Preserving existing TLS certificate because --skip-ssl was requested"
  fi

  if [[ "$use_existing_ssl" == "true" ]]; then
    cat > "$nginx_site" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${server_names};
    return 301 https://\$host\$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name ${server_names};

    ssl_certificate ${certificate_dir}/fullchain.pem;
    ssl_certificate_key ${certificate_dir}/privkey.pem;
    client_max_body_size 90m;
    proxy_connect_timeout 30s;
    proxy_send_timeout 120s;
    proxy_read_timeout 120s;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Connection "";
    }
}
EOF
  else
    cat > "$nginx_site" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name ${server_names};

    client_max_body_size 90m;
    proxy_connect_timeout 30s;
    proxy_send_timeout 120s;
    proxy_read_timeout 120s;

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";
    }
}
EOF
  fi

  ln -sfn "/etc/nginx/sites-available/${APP_NAME}" "/etc/nginx/sites-enabled/${APP_NAME}"
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx
}

configure_ssl() {
  if [[ "$SKIP_NGINX" == "true" || "$SKIP_SSL" == "true" || -z "$DOMAIN" ]]; then
    warn "Skipping SSL configuration"
    return
  fi

  if [[ -z "$LETSENCRYPT_EMAIL" ]]; then
    die "Let's Encrypt email is required for SSL. Pass --email ops@example.com or use --skip-ssl."
  fi

  command -v certbot >/dev/null 2>&1 || die "certbot is not installed. Re-run the installer without --skip-nginx."

  log "Checking Nginx configuration before SSL"
  nginx -t
  systemctl enable --now nginx
  systemctl reload nginx

  local certbot_domains
  certbot_domains=(-d "$DOMAIN")
  if [[ "$DOMAIN" != www.* ]] && getent hosts "www.${DOMAIN}" >/dev/null 2>&1; then
    certbot_domains+=(-d "www.${DOMAIN}")
  fi

  log "Requesting Let's Encrypt certificate for ${DOMAIN}"
  if certbot --nginx --non-interactive --agree-tos \
    --email "$LETSENCRYPT_EMAIL" \
    "${certbot_domains[@]}" \
    --redirect; then
    log "SSL certificate installed for ${DOMAIN}"
  else
    warn "Let's Encrypt failed. Common causes: domain DNS does not point to this server, ports 80/443 are blocked, or Nginx cannot serve the ACME challenge."
    warn "Useful checks: dig +short ${DOMAIN}; curl -I http://${DOMAIN}; journalctl -u nginx -n 80 --no-pager"
    return 1
  fi
}

configure_firewall() {
  if command -v ufw >/dev/null 2>&1; then
    log "Configuring UFW firewall if active"
    ufw allow OpenSSH >/dev/null || true
    if [[ "$SKIP_NGINX" != "true" ]]; then
      ufw allow 'Nginx Full' >/dev/null || true
    else
      ufw allow "${PORT}/tcp" >/dev/null || true
    fi
  fi
}

health_check() {
  log "Running local health check"
  sleep 5
  local app_healthy="true"
  if curl -fsS --max-time 15 "http://127.0.0.1:${PORT}/fa" >/dev/null; then
    log "Local app health check passed"
  else
    app_healthy="false"
    warn "Local app health check failed. Inspect logs with: journalctl -u ${APP_NAME} -f"
    systemctl --no-pager --full status "${APP_NAME}" || true
    journalctl -u "${APP_NAME}" -n 80 --no-pager || true
  fi

  if [[ "$SKIP_NGINX" != "true" && -n "$DOMAIN" ]]; then
    local nginx_status
    nginx_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 --resolve "${DOMAIN}:80:127.0.0.1" "http://${DOMAIN}/fa" || true)"
    if [[ "$nginx_status" == "200" || "$nginx_status" == "307" || "$nginx_status" == "308" ]]; then
      log "Public Nginx health check passed with HTTP ${nginx_status}"
    else
      warn "Public Nginx health check returned HTTP ${nginx_status:-000}. Check server_name, DNS, and proxy_pass."
      nginx -t || true
      journalctl -u nginx -n 80 --no-pager || true
    fi

    if [[ -s "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" && -s "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" ]]; then
      local https_status
      https_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 --resolve "${DOMAIN}:443:127.0.0.1" "https://${DOMAIN}/fa" || true)"
      if [[ "$https_status" == "200" || "$https_status" == "307" || "$https_status" == "308" ]]; then
        log "Public HTTPS health check passed with HTTP ${https_status}"
      else
        app_healthy="false"
        warn "Public HTTPS health check returned HTTP ${https_status:-000}. Check the TLS certificate and Nginx proxy."
        journalctl -u nginx -n 80 --no-pager || true
      fi
    fi
  fi

  local db_status
  db_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "http://127.0.0.1:${PORT}/api/health/database" || true)"
  if [[ "$db_status" == "200" ]]; then
    log "Database health check passed"
  else
    warn "Database health check returned HTTP ${db_status:-000}. Check DATABASE_URL and outbound access to the database host."
    warn "Manual test: printf 'SELECT 1;\\n' | npx prisma db execute --stdin --schema prisma/schema.prisma"
  fi

  local support_status settings_status
  support_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "http://127.0.0.1:${PORT}/fa/support" || true)"
  if [[ "$support_status" == "200" ]]; then
    log "Support/contact page health check passed"
  else
    warn "Support/contact page returned HTTP ${support_status:-000}. Check contact settings and application logs."
  fi

  settings_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "http://127.0.0.1:${PORT}/api/settings" || true)"
  if [[ "$settings_status" == "200" ]]; then
    log "Public settings health check passed"
  else
    warn "Public settings endpoint returned HTTP ${settings_status:-000}. Contact menu settings may not load."
  fi

  [[ "$app_healthy" == "true" ]]
}

print_summary() {
  local public_url
  if [[ -n "$APP_BASE_URL" ]]; then
    public_url="$APP_BASE_URL"
  elif [[ -n "$DOMAIN" ]]; then
    public_url="http://${DOMAIN}"
    if [[ "$SKIP_SSL" != "true" || ( -s "/etc/letsencrypt/live/${DOMAIN}/fullchain.pem" && -s "/etc/letsencrypt/live/${DOMAIN}/privkey.pem" ) ]]; then
      public_url="https://${DOMAIN}"
    fi
  else
    public_url="http://SERVER_IP:${PORT}"
  fi

  local database_summary
  if [[ "$MANAGED_POSTGRES" == "true" ]]; then
    database_summary="local PostgreSQL database '${DB_NAME}' with user '${DB_USER}'"
  else
    database_summary="external PostgreSQL DATABASE_URL from installer input"
  fi

  cat <<EOF

${INSTALL_MODE^} complete.

App service:
  systemctl status ${APP_NAME}
  journalctl -u ${APP_NAME} -f

Application:
  ${public_url}/fa
  ${public_url}/fa/support
  ${public_url}/fa/dashboard
  ${public_url}/fa/admin
  ${public_url}/fa/admin/support
  ${public_url}/api/markets

Database:
  ${database_summary}

Admin login:
  email: ${ADMIN_EMAIL}
  allowlist: ${ADMIN_EMAIL}${ADMIN_EMAILS:+,${ADMIN_EMAILS}}

Environment files:
  ${APP_DIR}/.env.production
  ${APP_DIR}/.env.local
  ${APP_DIR}/prisma/.env

EOF
}

main() {
  require_root
  load_existing_env_for_update
  prompt_if_needed
  validate_inputs

  if [[ "$INSTALL_MODE" == "update" ]]; then
    log "Starting production update"
    log "App directory: ${APP_DIR}"
    log "App user: ${APP_USER}"
    log "Skipping PostgreSQL creation because update mode uses existing DATABASE_URL"
    install_nodejs
    write_env_files
    ensure_swap
    install_app_dependencies
    setup_prisma
    seed_production_data
    build_app
    restart_existing_service
    if [[ -n "$DOMAIN" && "$SKIP_NGINX" != "true" ]]; then
      configure_nginx
      configure_firewall
      configure_ssl
    fi
    if ! health_check; then
      rollback_update
      die "The updated release failed its local health check. The previous release was restored; inspect journalctl -u ${APP_NAME} for details."
    fi
    finalize_update
    print_summary
    return
  fi

  log "Starting full production installation"
  log "App directory: ${APP_DIR}"
  log "App user: ${APP_USER}"

  install_system_packages
  install_nodejs
  setup_postgres
  write_env_files
  ensure_swap
  install_app_dependencies
  setup_prisma
  seed_production_data
  build_app
  create_systemd_service
  configure_nginx
  configure_firewall
  configure_ssl
  health_check
  print_summary
}

main "$@"
