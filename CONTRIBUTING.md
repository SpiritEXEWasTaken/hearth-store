# Writing a store entry

Start from an existing entry in `apps/` and check it locally:

```sh
cargo install --locked --git https://github.com/SpiritEXEWasTaken/hearth --features tool hearth-store
hearth-store lint .
hearth-store render . <id> --option gpu=vaapi     # the merged compose file for those options
hearth-store combos . --out /tmp/combos && for d in /tmp/combos/*/; do (cd "$d" && docker compose config -q); done
```

## Rules

- **id**: reverse-domain, lowercase, never changes (`org.jellyfin.jellyfin`). The folder has the same name.
- **One app, one entry.** Nvidia/VAAPI builds, editions, "with machine learning" etc. are `options` that pick
  `variants`. CI compares the main image and the upstream source with every other entry.
- **Tags are tracks** (`latest`, `stable`, `16`, `v3`, `9-alpine`). Anything with `<digit>.<digit>` or a digest is a
  pin and needs `pin_reasons: {<image without tag>: why}`.
- **Published ports use variables** from `ports` (`"${WEB_PORT}:8096"`), so Hearth can move them when the default is
  taken. Ports devices must find (DNS 53, discovery) are `movable: false`.
- **App data lives under `${APP_DATA}`** (Hearth fills in `/var/lib/hearth/data/<app>`), or in a folder option.
  Other bind mounts are limited to `/etc/localtime`, `/run/dbus`, `/dev/dri`, `/dev/bus/usb`, `/dev/serial`.
  List folders that must exist before the first start (and their owner) in `data_dirs`.
- **Variables Hearth fills in:** `PUID`, `PGID`, `TZ`, `APP_DATA`, `RENDER_GID`, `VIDEO_GID`. Everything else comes
  from `env` (fixed value or `generate: password|hex32`), `ports` or an option.
- **Secrets are generated**, never written in the entry. Mark the ones the user needs (an admin password) with
  `show_as`; admins see them under "Show sign-in details" on the app's page.
- **No `container_name`, no `x-hearth`** in compose files: Hearth names containers after the app and writes
  `x-hearth` itself.
- **Requirements are honest:** `ram_mb` (to run at all), `data_mb` (its own data, not your media),
  `architectures` (CI checks them), `gpu`, `host_network`, and `web.https` (`required` makes Hearth turn HTTPS on).
- **notice** for what's *not* included ("No movies, TV shows or music are provided").
- **Screenshots**: at least one when the app has a web page; `source: own`, or the upstream URL plus its `license`.

## Programs instead of Docker apps

Some apps are command-line programs, not web services (Claude Code is one). Those entries say
`kind: native` and have a `native:` block instead of `compose.yaml`:

```yaml
kind: native
notice: Installs the program for one Linux user; it runs with that user's permissions.
native:
  hosts: [downloads.example.org, example.org]   # the only hosts the steps may contact
  check_url: https://downloads.example.org/latest  # CI requests this
  integrity:
    method: both
    text: The installer checks the SHA-256 of the program against a manifest signed with the vendor's key
  needs: [curl, gpg, bash]
  install: [ …typed steps… ]
  update:  [ …typed steps… ]
  version: ["{home}/.local/bin/prog", --version]
  remove:  [.local/bin/prog, .local/share/prog]
```

- A native entry has **no** `compose.yaml`, `variants`, `ports`, `env`, `options`, `data_dirs`,
  `addons` or `setup`; `hearth-store lint` rejects them.
- **Steps are typed**, never shell text: `fetch_text` (a short text checked against an anchored
  pattern), `fetch` (a file into a scratch folder), `gpg_verify` (a detached signature with a pinned
  40-digit fingerprint), `sha256_json` (a checksum from a downloaded manifest) and `run` (an argument
  list). So CI can say exactly what an entry contacts and starts.
- Steps run as the **Linux user chosen at install time, never as root**. Every address must be
  `https://` on one of `native.hosts`, and the program a `run` step starts is either a path in that
  user's home folder or one of `bash sh tar unzip uv pipx python3 npm`.
- Uninstall removes only the `remove` paths, which must be at least two parts deep under `.local/`.
  The user's own settings (for example `~/.claude`) are never listed.
- CI requests every native or package entry's `check_url`. Run the same check locally with
  `hearth-store check-urls .`.
- The full format and the reasoning are in `docs/native-entries.md` in the Hearth repository.

## Programs from the system package manager

Some apps only come as a distro package or from the vendor's own apt repository (Claude Desktop is
one). Those entries say `kind: package` and have a `package:` block instead of `compose.yaml`:

```yaml
kind: package
notice: Hearth installs this with apt as root, for every user on this server.
package:
  name: example-desktop                     # what apt installs, updates and removes
  hosts: [downloads.example.org]            # the only hosts a step may contact
  check_url: https://downloads.example.org/key.asc   # CI requests this
  distros: [{id: debian, min_version: "12"}, {id: ubuntu, min_version: "22.04"}]
  integrity: {method: signature, text: apt checks the package against the vendor's key…}
  install:
    - apt_key: {url: "https://downloads.example.org/key.asc", keyring: example.asc, fingerprint: 31DD…}
    - apt_repo: {file: example.list, url: "https://downloads.example.org/apt", suite: stable, components: [main], keyring: example.asc, architectures: [amd64, arm64]}
    - apt_update: {repo: example.list}
    - apt_install: {package: example-desktop}
  update:
    - apt_update: {repo: example.list}
    - apt_install: {package: example-desktop}
  remove:
    - apt_remove: {package: example-desktop}
    - apt_forget: {file: example.list, keyring: example.asc}
  version: [dpkg-query, -W, "-f=${Version}", example-desktop]
```

- A package entry has **no** `compose.yaml`, `variants`, `ports`, `env`, `options`, `data_dirs`,
  `addons`, `setup` or `web`, and no `native:` block; `hearth-store lint` rejects them.
- **Steps are typed**, never shell text: `apt_key` (the repository key, with a pinned 40-digit
  fingerprint), `apt_repo` (one `deb` line in `/etc/apt/sources.list.d`), `apt_update` (that one
  repository only), `apt_install`, `apt_remove` and `apt_forget` (remove the repository and key).
- They run **as root for the whole server**, so the entry needs the `system:write` scope at install
  and a `notice` that says so. `package.distros` names the systems that work, from `/etc/os-release`.
- `install` has exactly one `apt_install` and `remove` exactly one `apt_remove`, both naming
  `package.name`. A repository must be refreshed (`apt_update`) before its package is installed.
- The full format and the reasoning are in `docs/package-entries.md` in the Hearth repository.

## Install options

| kind | what it does |
|---|---|
| `gpu` | choices with `needs: dri / intel / amd / nvidia`; `default: auto` picks the best hardware found |
| `choice` | pick one; each choice can add `variants` and `env` values |
| `switch` | `on` / `off`, each with `variants` and `env` |
| `folder` | a host folder, stored in `env` (default under `${APP_DATA}`; other folders must already exist) |
| `text` | one line of text, stored in `env` |

Variants are compose override files. Lists are joined, `environment`/`labels` merge by key, `volumes`/`devices`
by container path, and `x-remove-services: [name]` drops a service (e.g. Immich without machine learning).

## Add-ons, labels, other builds

- `addons: [{entry, reason, default}]`: other entries offered with this app. Each stays its own entry and app.
- `fields: {VARIABLE: {label, help}}`: plain-language labels on the Easy Config form.
- `also_images: [image]`: older or third-party builds of the same app, so installed copies are recognised.
- `builtin_backup: {steps: [text], docs: https://…}`: the app's own backup feature, if it has one. Hearth shows
  it after an off-box backup of the app. Leave it out for apps whose only backup is their data folder.
