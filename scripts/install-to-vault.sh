#!/usr/bin/env bash
set -euo pipefail

PLUGIN_ID="readable-md"
CONFIG_DIR=".obsidian"
CREATE_CONFIG=0
VAULT_PATH=""
APPLY=0
ARTIFACTS=("manifest.json" "main.js" "styles.css")

usage() {
  cat <<'EOF'
Usage: scripts/install-to-vault.sh --vault <path> [--config-dir <name>] [--create-config] [--dry-run | --apply] [--plugin-id <id>]

Safely preview or deploy built Obsidian plugin artifacts (manifest.json, main.js, styles.css)
into <vault>/<config-dir>/plugins/<plugin-id>/.

Options:
  --vault <path>        Absolute or relative path to target Obsidian vault (required)
  --config-dir <name>   Obsidian config folder name (default: .obsidian; e.g. .obsidian-mobile)
  --create-config       Create <vault>/<config-dir> if absent (for Send-Only mirror vaults; touches ONLY plugins/<id>/)
  --plugin-id <id>      Target plugin directory name (default: readable-md)
  --dry-run             Preview sizes, SHA-256 hashes, and target path without writing (default)
  --apply               Create target folder if needed, copy the 3 artifacts, and verify SHA-256
  -h, --help            Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --vault)
      if [[ $# -lt 2 ]]; then
        echo "ERROR: --vault requires a path argument." >&2
        exit 1
      fi
      VAULT_PATH="$2"
      shift 2
      ;;
    --vault=*)
      VAULT_PATH="${1#*=}"
      shift
      ;;
    --plugin-id)
      if [[ $# -lt 2 ]]; then
        echo "ERROR: --plugin-id requires an identifier argument." >&2
        exit 1
      fi
      PLUGIN_ID="$2"
      shift 2
      ;;
    --plugin-id=*)
      PLUGIN_ID="${1#*=}"
      shift
      ;;
    --config-dir)
      if [[ $# -lt 2 ]]; then
        echo "ERROR: --config-dir requires a folder name argument (e.g. .obsidian-mobile)." >&2
        exit 1
      fi
      CONFIG_DIR="$2"
      shift 2
      ;;
    --config-dir=*)
      CONFIG_DIR="${1#*=}"
      shift
      ;;
    --create-config)
      CREATE_CONFIG=1
      shift
      ;;
    --dry-run)
      APPLY=0
      shift
      ;;
    --apply)
      APPLY=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$VAULT_PATH" ]]; then
  echo "ERROR: --vault <path> is required." >&2
  usage >&2
  exit 1
fi

if [[ -z "$PLUGIN_ID" || "$PLUGIN_ID" == */* || "$PLUGIN_ID" == ".." || "$PLUGIN_ID" == "." ]]; then
  echo "ERROR: Invalid --plugin-id: '$PLUGIN_ID'." >&2
  exit 1
fi

if [[ -z "$CONFIG_DIR" || "$CONFIG_DIR" == */* || "$CONFIG_DIR" == ".." || "$CONFIG_DIR" == "." || "$CONFIG_DIR" != .* ]]; then
  echo "ERROR: Invalid --config-dir: '$CONFIG_DIR' (must be a single dot-prefixed folder like .obsidian or .obsidian-mobile)." >&2
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

for artifact in "${ARTIFACTS[@]}"; do
  if [[ ! -f "$REPO_ROOT/$artifact" ]]; then
    echo "ERROR: Missing build artifacts. Run 'npm run build' first. (missing: $artifact)" >&2
    exit 1
  fi
done

if [[ ! -d "$VAULT_PATH" ]]; then
  echo "ERROR: Vault directory does not exist: $VAULT_PATH" >&2
  exit 1
fi

if [[ ! -d "$VAULT_PATH/$CONFIG_DIR" && "$CREATE_CONFIG" -eq 0 ]]; then
  echo "ERROR: Target directory is missing '$CONFIG_DIR/': $VAULT_PATH (pass --create-config to initialize plugins only)" >&2
  exit 1
fi

TARGET_DIR="$VAULT_PATH/$CONFIG_DIR/plugins/$PLUGIN_ID"

file_size() {
  wc -c < "$1" | tr -d '[:space:]'
}

file_sha256() {
  sha256sum "$1" | awk '{print $1}'
}

if [[ "$APPLY" -eq 0 ]]; then
  echo "[DRY-RUN] Planned deployment to: $TARGET_DIR"
  for artifact in "${ARTIFACTS[@]}"; do
    src="$REPO_ROOT/$artifact"
    size="$(file_size "$src")"
    hash="$(file_sha256 "$src")"
    echo "  - $artifact (${size} B) sha256=$hash"
  done
  echo "[DRY-RUN] No files were copied. Re-run with --apply to deploy."
  exit 0
fi

mkdir -p "$TARGET_DIR"
echo "[APPLY] Deploying ${#ARTIFACTS[@]} artifacts to: $TARGET_DIR"

for artifact in "${ARTIFACTS[@]}"; do
  src="$REPO_ROOT/$artifact"
  dst="$TARGET_DIR/$artifact"
  src_hash="$(file_sha256 "$src")"
  src_size="$(file_size "$src")"
  cp -f "$src" "$dst"
  dst_hash="$(file_sha256 "$dst")"
  if [[ "$src_hash" != "$dst_hash" ]]; then
    echo "ERROR: SHA-256 mismatch after copying $artifact (src=$src_hash dst=$dst_hash)" >&2
    exit 1
  fi
  echo "  OK  $artifact (${src_size} B) sha256=$dst_hash"
done

echo "[APPLY] Verified all ${#ARTIFACTS[@]} artifacts with matching SHA-256 checksums."
echo "Next step: Reload Obsidian or toggle '$PLUGIN_ID' off/on under Settings -> Community Plugins."
