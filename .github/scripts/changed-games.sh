#!/usr/bin/env bash
# Prints which games need testing, as JSON lists for the job matrices in tests.yml.
# Usage: changed-games.sh <base commit>. With no usable base commit, every game is tested.
set -euo pipefail

jest_games='bertymon island-attack lalu' # Tested by the root package.json.
package_games='slimy-stretch tower-defense' # Have their own package.json.
e2e_games='bertymon island-attack' # Have *.e2e.test.js browser tests.

base=${1:-}
changed=' '
add() { changed+="$* "; }

if [[ -n $base ]] && git cat-file -e "$base^{commit}" 2>/dev/null; then
  # --no-renames lists both names, so moving a file out of a game counts as changing that game.
  files=$(git diff --name-only --no-renames "$base" HEAD)
else
  files='.github/workflows/tests.yml'
fi

while IFS= read -r file; do
  case $file in
    *.md) ;;
    .github/*) add "$jest_games $package_games" ;;
    package.json | package-lock.json) add "$jest_games" ;;
    jest.config.js | jest-transform-esm.js) add "$jest_games" ;;
    playwright.config.js) add "$e2e_games" ;;
    */*) add "${file%%/*}" ;;
  esac
done <<<"$files"

# Print name=["game", ...] with the games from the list that changed.
print_list() {
  local name=$1 list='' game
  shift
  for game in "$@"; do
    if [[ $changed == *" $game "* ]]; then
      list+="${list:+,}\"$game\""
    fi
  done
  echo "$name=[$list]"
}

# shellcheck disable=SC2086 # Splitting the lists into words is the point.
{
  print_list jest $jest_games
  print_list package $package_games
  print_list e2e $e2e_games
}
