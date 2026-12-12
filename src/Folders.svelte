<script>
  import { app, countOf, foldersShown, openNewFolder, same, show, toggleFolders } from './notes.svelte.js';

  const library = [
    { glyph: 'tray', title: 'All Notes', loc: { kind: 'all' } },
    { glyph: 'trash', title: 'Recently Deleted', loc: { kind: 'deleted' } },
  ];
  let mine = $derived(app.folders.map(f => ({ glyph: 'folder', title: f.name, loc: { kind: 'folder', id: f.id } })));
</script>

{#snippet place({ glyph, title, loc })}
  {@const count = countOf(loc)}
  <li>
    <button class="ui-list-row ui-list-row--sidebar" type="button" aria-current={same(app.loc, loc)}
      aria-label={title + ', ' + count + ' note' + (count === 1 ? '' : 's')} data-testid={'notes-folder-' + (loc.id ?? loc.kind)}
      onclick={() => show(loc)}>
      <span class="ui-list-media"><ui-image-view image={glyph} point-size="20" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
      <span class="ui-list-title">{title}</span>
      <span class="ui-list-secondary">{count}</span>
    </button>
  </li>
{/snippet}

<nav id="folders" class="ui-workspace-primary ui-workspace-pane" aria-labelledby="folders-title" data-testid="notes-folders"
  inert={!foldersShown()}>
  <header class="ui-title-bar ui-title-bar--centered">
    <button class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-primary-back" type="button" aria-label="Hide Folders"
      data-testid="notes-folders-close" onclick={toggleFolders}>
      <ui-image-view image="sidebar.left" point-size="19" aria-hidden="true"></ui-image-view>
    </button>
    <h2 id="folders-title" class="ui-title-bar-title" tabindex="-1">Folders</h2>
  </header>
  <div class="ui-workspace-scroll ui-sidebar-content folders">
    {#if !app.loadFailed}
      <section class="ui-section" aria-labelledby="library-title">
        <h3 id="library-title" class="ui-section-header ui-list-secondary">Library</h3>
        <ul class="ui-list ui-list--grouped-media">
          {#each library as entry (entry.loc.kind)}{@render place(entry)}{/each}
        </ul>
      </section>
      <section class="ui-section" aria-labelledby="my-folders-title">
        <h3 id="my-folders-title" class="ui-section-header ui-list-secondary">My Folders</h3>
        <ul class="ui-list ui-list--grouped-media">
          {#each mine as entry (entry.loc.id)}{@render place(entry)}{/each}
        </ul>
      </section>
    {/if}
  </div>
  <footer class="ui-workspace-pane-foot ui-workspace-pane-foot--centered">
    <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="New Folder" data-testid="notes-new-folder"
      onclick={() => openNewFolder()}>
      <ui-image-view image="folder.badge.plus" point-size="19" aria-hidden="true"></ui-image-view>
    </button>
  </footer>
</nav>
