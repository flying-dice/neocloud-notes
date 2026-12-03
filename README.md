# Notes, a NeoCloud app

A Framework7 notes app with folders, pinned notes and search. Notes are stored in the app's own Postgres schema.
It registers with the [NeoCloud desktop](https://github.com/flying-dice/neocloud-apps) at `kv://apps/registry` when
the desktop is available. It can also run on its own.

## Install

In NeoCloud, use **Projects → Add from releases**. Choose GitHub, keep the default host, use app name `notes`, enter
`flying-dice/neocloud-notes`, and set the asset pattern to `notes-*.tar.gz`. The repository is public. Use a
NeoCloud build with support for [resource URIs](https://github.com/flying-dice/neoc/commit/c652650ae0ad04b4f53b92e7b239993484e1ecb4)
and accept the declared modules when installing the first release.

## Developing

Install the pinned Framework7 and icon dependencies and build the packaged web assets.

```sh
npm ci
npm run build
python3 -I scripts/check_links.py requirements
```

The [requirements vault](requirements/index.md) includes the [OS 27 comparison](requirements/designs/003-os27-browser-alignment.md).

## Releasing

Push a version tag to GitHub. GitHub Actions validates the app archive and publishes
`notes-<version>.tar.gz` as a release asset. A tag such as `v1.2.0-rc.1` publishes a prerelease.

```sh
git tag v1.2.0
git push origin v1.2.0
```
