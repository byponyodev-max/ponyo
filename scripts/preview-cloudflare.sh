#!/usr/bin/env bash

set -o pipefail

printf 'Starting Ponyo hot-reload preview...\n'
printf 'Local preview: http://localhost:3001\n'
printf 'Waiting for the Cloudflare URL...\n\n'

docker compose --profile cloudflare-preview up --build --watch --force-recreate frontend-preview cloudflare-preview 2>&1 |
	while IFS= read -r line || [[ -n "$line" ]]; do
		if [[ "$line" =~ (https://[[:alnum:]-]+\.trycloudflare\.com) ]]; then
			printf '\nCloudflare preview: %s\n\n' "${BASH_REMATCH[1]}"
		elif [[ "$line" =~ [Ff]ailed|[Ee]rror|[Ee]xited|[Rr]estarting ]]; then
			printf '%s\n' "$line"
		fi
	done
