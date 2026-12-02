# Notes, a NeoCloud app

The Framework7 iPad Notes app, published as a NeoCloud release archive.

- `app/` is the app: `main.luau`, `public/`, and the `neocloud.json` manifest (`name`, `version`, `description`).
- Pushing a tag `vX.Y.Z` runs the pipeline: it stamps the version into the manifest, tars `app/` into
  `notes-X.Y.Z.tar.gz`, uploads it to the package registry and creates a release linking it. A tag like
  `v1.2.0-rc.1` makes a prerelease, which an auto-deploying NeoCloud app stores as a preview.

It appears on the NeoCloud desktop ([flying-dice/neocloud-apps](../neocloud-apps)) by itself: it binds the
desktop's shared `registry` namespace (`"APPS": { "kv": "apps/registry", "optional": true }` in `app/neocloud.json`)
and writes its entry each time it loads. On a node without the desktop the write fails quietly and the app runs as
usual.

To install it on a NeoCloud node: **Connections** → add this GitLab with a token that has `read_api`, then
**Projects → Add from releases** with `flying-dice/neocloud-notes` and the asset pattern `notes-*.tar.gz`.

Releasing:

```sh
git tag v1.1.0 && git push origin v1.1.0
```
