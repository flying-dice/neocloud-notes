<script>
  import { onMount } from 'svelte';
  import { app, foldersShown, start, toggleFolders, undo } from './notes.svelte.js';
  import Folders from './Folders.svelte';
  import NoteList from './NoteList.svelte';
  import NoteDetail from './NoteDetail.svelte';
  import Sheets from './Sheets.svelte';

  onMount(start);
</script>

<ui-window draws-system-chrome="false" tint-color="light-dark(#764800, #ffcb71)">
  <main id="workspace" class="ui-workspace ui-workspace--compact-drawer" class:show-primary={foldersShown()}
    class:show-detail={app.pane === 'note'} data-pane={app.pane} data-testid="notes-workspace">
    <Folders />
    <NoteList />
    <NoteDetail />
    <button class="ui-workspace-scrim" type="button" tabindex="-1" aria-label="Close Folders" data-testid="notes-folders-scrim"
      hidden={app.docked || !app.foldersOpen} onclick={toggleFolders}></button>
  </main>
  <div id="toast" role="status">
    {#if app.toast}
      <p class="ui-toast"><span>{app.toast.text}</span>
        {#if app.toast.undo}<button class="ui-toast-action" type="button" onclick={undo}>Undo</button>{/if}
      </p>
    {/if}
  </div>
  <Sheets />
</ui-window>
