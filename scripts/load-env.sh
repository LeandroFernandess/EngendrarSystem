#!/bin/sh
# Source-safe .env loader (12.4): the deployment .env is not shell-parseable
# (values contain spaces/UTF-8), so parse KEY=VALUE lines manually.
# Usage: . "$(dirname "$0")/load-env.sh" "$ENV_FILE"   (exports the variables)
# Export every KEY=VALUE line of the given file (comments and blanks skipped).
# Argument: path of the .env file.
load_env_file() {
    _env_file=${1:?usage: load_env_file <path>}
    while IFS= read -r line || [ -n "$line" ]; do
        case "$line" in
            ""|\#*) continue ;;
        esac
        case "$line" in
            *=*)
                _key=$(printf '%s' "$line" | sed 's/=.*//' | tr -d ' \t')
                _val=$(printf '%s' "$line" | cut -d= -f2-)
                export "$_key=$_val"
                ;;
        esac
    done < "$_env_file"
}
