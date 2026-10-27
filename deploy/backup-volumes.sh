#!/bin/sh
set -eu
umask 077
backup_dir=/root/backups/psf
mkdir -p "$backup_dir"

prune() {
  # Daily pruning at 29 complete days keeps the maximum age below 30 days.
  # Include dated, encrypted pre-release checkpoints under the same 30-day policy.
  # Neither live volumes nor arbitrary backup files are eligible.
  find "$backup_dir" -maxdepth 1 -type f \( -name 'psf-files-*.tar.gz' -o -name 'pre-v1-????????T??????Z.tar.gz.enc' \) -mtime +28 -delete
}
if [ "${1:-}" = --prune ]; then
  [ "$#" -eq 1 ]
  prune
  exit 0
fi
[ "$#" -eq 0 ]
api_uuid=${PSF_API_RESOURCE_UUID:?Set the PSF API resource UUID}
case "$api_uuid" in *[!a-zA-Z0-9]*|'') exit 2 ;; esac
api_container=$(docker ps --filter "name=$api_uuid" --filter health=healthy --format '{{.Names}}')
[ -n "$api_container" ]
[ "$(printf '%s\n' "$api_container" | wc -l)" -eq 1 ]
stamp=$(date -u +%Y%m%dT%H%M%SZ)
temp="$backup_dir/psf-files-$stamp.tar.gz.tmp"
trap 'rm -f "$temp"' EXIT
docker exec "$api_container" tar -czf - -C /app articles media > "$temp"
tar -tzf "$temp" >/dev/null
mv "$temp" "$backup_dir/psf-files-$stamp.tar.gz"
prune
