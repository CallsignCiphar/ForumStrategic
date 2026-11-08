#!/bin/bash
# Fixed migrated staging resources only; production is deliberately unsupported.
set -euo pipefail
umask 077
base=/root/backups/psf-staging-files
key=/root/psf-coolify-recovery/migration-backup-key
api=api-yvfjwt6ulrbgp22zzae3z2jg

prune() {
  # A daily run at 29 complete days keeps the maximum age below 30 days.
  # Match only this job's dated encrypted regular files, never links or checkpoints.
  find "$base" -maxdepth 1 -type f -name 'psf-files-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z.tar.gpg' -mtime +28 -delete
}
if [ "${1:-}" = --prune ]; then
  [ "$#" -eq 1 ]
  [ -d "$base" ]
  prune
  exit 0
fi
[ "$#" -eq 0 ]
exec 9>/run/lock/psf-staging-files-backup.lock
flock -n 9 || exit 0
install -d -m 0700 "$base"
test "$(docker inspect -f '{{.State.Health.Status}}' "$api")" = healthy
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/articles"}}{{.Name}}{{end}}{{end}}' "$api")" = psf-staging-articles-20261107
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/media"}}{{.Name}}{{end}}{{end}}' "$api")" = psf-staging-media-20261107
temp=$(mktemp "$base/.psf-files.XXXXXXXX")
trap 'rm -f -- "$temp"' EXIT
docker exec "$api" tar -czf - -C /app articles media | gpg --batch --pinentry-mode loopback --passphrase-file "$key" --symmetric --cipher-algo AES256 --compress-algo none --output - > "$temp"
gpg --batch --pinentry-mode loopback --passphrase-file "$key" --decrypt "$temp" | tar -tzf - >/dev/null
final="$base/psf-files-$(date -u +%Y%m%dT%H%M%SZ).tar.gpg"
test ! -e "$final"
mv -T -- "$temp" "$final"
prune
logger -t psf-staging-backup 'Encrypted PSF file backup verified.'
echo 'Encrypted PSF file backup verified.'
