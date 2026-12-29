#!/usr/bin/env bash
set -euo pipefail

dir=$(mktemp -d /var/tmp/test-public.XXXXXXXX)
trap 'rm -rf "$dir"' EXIT
root=$dir/site
src=$dir/src
mkdir -p "$root/releases/initial" "$root/history" "$src"/{assets/{js,css},como-llegar,en,estacionamiento,movilidades,pruebas}
printf 'PUBLIC_CONTENT_DIR=%s/releases/initial\n' "$root" > "$root/release.env"
git init -q -b main "$src"
git init -q --bare "$dir/cache"
for file in carta.html index.html privacidad.html robots.txt sitemap.xml assets/js/menu.js assets/css/customer-menu.css \
    como-llegar/index.html en/index.html estacionamiento/index.html movilidades/index.html pruebas/index.html; do
    echo "$file" > "$src/$file"
done
install -m 644 "$src/robots.txt" "$root/releases/initial/robots.txt"
git -C "$src" add .
git -C "$src" -c user.name=Prueba -c user.email=test@example.invalid commit -qm inicial
sha=$(git -C "$src" rev-parse HEAD)
sed -e "s|^root=.*|root=$root|" -e "s|^cache=.*|cache=$dir/cache|" \
    -e "s|^origin=.*|origin=file://$src|" -e 's/^reader=.*/reader=()/' \
    -e '/^    chown /d' scripts/deploy-public.sh > "$dir/deploy"

docker() {
    if [[ $* == *' up '* ]]; then
        [[ ${!#} == public ]] || return 1
        cat release.env >> activations
    fi
}
curl() {
    if [[ ${fail:-} == yes ]]; then return 1; fi
    local url=${4#https://lagunacanrash.com/}
    cp "$(cut -d= -f2 release.env)/${url%%\?*}" "$6"
}
sleep() { :; }
export -f docker curl sleep

if SSH_ORIGINAL_COMMAND='id' bash "$dir/deploy"; then exit 1; fi
SSH_ORIGINAL_COMMAND=0000000000000000000000000000000000000000 bash "$dir/deploy"
test ! -f "$root/activations"
export SSH_ORIGINAL_COMMAND=$sha
if fail=yes bash "$dir/deploy"; then exit 1; fi
grep -Fxq "PUBLIC_CONTENT_DIR=$root/releases/initial" "$root/release.env"
test "$(wc -l < "$root/activations")" = 2
[[ $root/releases/initial/robots.txt -ef $root/releases/$sha/robots.txt ]]
bash "$dir/deploy"
bash "$dir/deploy"
grep -Fxq "PUBLIC_CONTENT_DIR=$root/releases/$sha" "$root/release.env"
grep -Fxq "PUBLIC_CONTENT_DIR=$root/releases/initial" "$root/history/before-$sha.env"
ln -s /etc/passwd "$src/assets/link"
git -C "$src" add assets/link
git -C "$src" -c user.name=Prueba -c user.email=test@example.invalid commit -qm enlace
export SSH_ORIGINAL_COMMAND
SSH_ORIGINAL_COMMAND=$(git -C "$src" rev-parse HEAD)
if bash "$dir/deploy"; then exit 1; fi
test ! -d "$root/releases/$SSH_ORIGINAL_COMMAND"
grep -Fxq "PUBLIC_CONTENT_DIR=$root/releases/$sha" "$root/release.env"
