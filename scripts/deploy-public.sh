#!/usr/bin/env bash
set -euo pipefail
umask 022

sha=${SSH_ORIGINAL_COMMAND:-}
[[ $sha =~ ^[0-9a-f]{40}$ ]] || exit 64
root=/opt/lagunacanrash-public
cache=/var/lib/canrash-public/repo.git
origin=https://github.com/abelardoDZV/lagunacanrash_public.git
site=https://lagunacanrash.com
reader=(runuser -u canrash-public --)
repo=("${reader[@]}" git --git-dir="$cache")
paths=(assets como-llegar en estacionamiento movilidades pruebas index.html carta.html privacidad.html robots.txt sitemap.xml)
cd "$root"
exec 9>.release.lock
flock -w 180 9
release="$root/releases/$sha"
work=$(mktemp -d /var/tmp/canrash-public.XXXXXXXX)
stage=
revert=0

compose() {
    docker compose --env-file release.env -f canrash-public.yml up -d --wait --wait-timeout 100 public
}

finish() {
    local result=$1
    trap - EXIT HUP INT TERM
    if (( revert )); then
        echo 'La verificación falló. Restaurando la revisión anterior.' >&2
        result=1
        mv -f .release.previous release.env
        compose || echo 'Falló la restauración de Public. Revisar el servicio.' >&2
    fi
    rm -rf -- "$work"
    if [[ -n $stage ]]; then rm -rf -- "$stage"; fi
    exit "$result"
}
trap 'finish "$?"' EXIT
trap 'exit 1' HUP INT TERM

current_main() {
    local remote
    remote=$("${repo[@]}" ls-remote --exit-code "$origin" refs/heads/main)
    if [[ ${remote%%[[:space:]]*} != "$sha" ]]; then
        echo 'La revisión fue sustituida en main. Se omite el despliegue.'
        exit 0
    fi
}

verify() {
    local file
    for file in index.html carta.html privacidad.html movilidades/index.html assets/js/menu.js assets/css/customer-menu.css; do
        curl -fsS --max-time 12 "$site/$file?revision=$sha" -o "$work/served" || return 1
        cmp -s "$release/$file" "$work/served" || return 1
    done
}

current_main
if [[ ! -d $release ]]; then
    "${repo[@]}" fetch --quiet --no-tags --depth=1 "$origin" refs/heads/main
    [[ $("${repo[@]}" rev-parse FETCH_HEAD) == "$sha" ]]
    "${repo[@]}" ls-tree -r "$sha" -- "${paths[@]}" > "$work/files"
    if grep -qvE '^100(644|755) blob ' "$work/files"; then exit 1; fi
    stage=$(mktemp -d "$root/releases/.incoming.XXXXXXXX")
    chown canrash-public "$stage"
    "${repo[@]}" archive "$sha" -- "${paths[@]}" | "${reader[@]}" tar -x -C "$stage" --no-same-owner
    chown -hR root:root "$stage"
    chmod -R u=rwX,go=rX "$stage"
    previous=$(sed -n 's/^PUBLIC_CONTENT_DIR=//p' release.env)
    if [[ $previous == "$root/releases/"* && -d $previous && $(stat -c %d "$work") == "$(stat -c %d "$root/releases")" ]]; then
        mkdir "$work/content"
        rsync -rpc --link-dest="$previous" "$stage/" "$work/content/"
        rm -rf -- "$stage"
        stage=$work/content
    fi
    for file in index.html carta.html movilidades/index.html assets/js/menu.js; do
        test -s "$stage/$file"
    done
    current_main
    mv -T "$stage" "$release"
    stage=
fi

printf 'PUBLIC_CONTENT_DIR=%s\n' "$release" > .release.next
docker compose --env-file .release.next -f canrash-public.yml config --quiet
if ! cmp -s .release.next release.env; then
    cp release.env .release.previous
    cp release.env "history/before-$sha.env"
    revert=1
    mv -f .release.next release.env
else
    rm .release.next
fi
compose
for attempt in 1 2 3 4; do
    if verify; then
        revert=0
        echo "Public verificado en $sha"
        finish 0
    fi
    echo "Verificación $attempt fallida." >&2
    sleep 3
done
exit 1
