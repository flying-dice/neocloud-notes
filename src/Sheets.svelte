<script>
  import { addFolder, app, closeSheet, editFolderName, folderName, noteAction, openMoveMenu, sheetError } from './notes.svelte.js';
  import { LIMIT } from './note.js';

  let dialog = $state();
  let sheet = $derived(app.sheet);
  let target = $derived(sheet?.kind === 'actions' ? app.notes.find(n => n.id === sheet.id) ?? app.note : null);
  let folderNotes = $derived(sheet?.kind === 'alert' ? app.notes.filter(n => n.deleted === null && n.folder === sheet.id).length : 0);
  let error = $derived(sheetError());

  // A native modal dialog keeps platform focus, Escape and modal accessibility (fleet-dialog).
  $effect(() => {
    if (sheet && !dialog.open) dialog.showModal();
    if (!sheet && dialog.open) dialog.close();
  });
  $effect(() => {
    if (!sheet) return;
    void sheet.kind;
    queueMicrotask(() => {
      const input = dialog.querySelector('input');
      if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); input.scrollLeft = input.scrollWidth; }
      else dialog.querySelector('[data-cancel]')?.focus();
    });
  });
</script>

<dialog bind:this={dialog} class="ui-sheet" class:ui-sheet--form={sheet?.kind === 'folder'} aria-labelledby="sheet-title"
  data-testid="notes-sheet" onclose={() => { if (app.sheet) closeSheet(); }}>
  {#if sheet?.kind === 'folder'}
    <form class="ui-sheet-form" novalidate onsubmit={event => { event.preventDefault(); void addFolder(); }}>
      <h2 id="sheet-title">New Folder</h2>
      <label class="ui-section">
        <span class="ui-section-header">Name</span>
        <input value={sheet.name} autocomplete="off" aria-label="Folder name" aria-describedby="folder-error" aria-invalid={!!error}
          placeholder="Recipes" data-testid="notes-folder-name" oninput={event => editFolderName(event.currentTarget.value)}>
      </label>
      <p id="folder-error" class="ui-section-footer" class:ui-section-footer--error={!!error} role="status">
        {error || 'Folders keep related notes together.'}
      </p>
      <div class="ui-sheet-actions">
        <button class="ui-action-button" type="button" data-cancel onclick={closeSheet}>Cancel</button>
        <button class="ui-action-button ui-action-button--prominent" type="submit" disabled={!sheet.name.trim() || !!error || sheet.busy}>Add</button>
      </div>
    </form>
  {:else if sheet?.kind === 'actions' && target}
    <h2 id="sheet-title">Note actions</h2>
    <div class="ui-sheet-choices">
      {#if sheet.row}
        <button class="ui-sheet-option" type="button" onclick={() => noteAction('row-pin', target.id)}>{target.pinned ? 'Unpin note' : 'Pin note'}</button>
        <button class="ui-sheet-option danger" type="button" onclick={() => noteAction('row-trash', target.id)}>Delete note</button>
      {:else}
        <button class="ui-sheet-option" type="button" onclick={() => noteAction('pin')}>{target.pinned ? 'Unpin note' : 'Pin note'}</button>
        <button class="ui-sheet-option" type="button" onclick={openMoveMenu}>Move to folder</button>
        <button class="ui-sheet-option danger" type="button" onclick={() => noteAction('trash')}>Delete note</button>
      {/if}
      <button class="ui-sheet-option" type="button" data-cancel onclick={closeSheet}>Cancel</button>
    </div>
  {:else if sheet?.kind === 'move'}
    <h2 id="sheet-title">Move to folder</h2>
    <div class="ui-sheet-choices">
      {#each app.folders as folder (folder.id)}
        {@const current = app.note?.folder === folder.id}
        <button class="ui-sheet-option ui-list-row" type="button" aria-current={current} onclick={() => noteAction('move-to', folder.id)}>
          <span class="ui-list-media"><ui-image-view image={current ? 'checkmark' : 'folder'} point-size="17" tint-color="currentColor" aria-hidden="true"></ui-image-view></span>
          <span class="ui-list-title">{folder.name}</span>
        </button>
      {/each}
      <button class="ui-sheet-option" type="button" data-cancel onclick={closeSheet}>Cancel</button>
    </div>
  {:else if sheet?.kind === 'alert'}
    {@const folder = sheet.alert === 'deleteFolder'}
    <h2 id="sheet-title">{folder ? 'Delete “' + folderName(sheet.id) + '”?' : 'Delete This Note Forever?'}</h2>
    <p class="ui-section-footer">
      {#if !folder}It cannot be brought back.
      {:else if folderNotes}Its {folderNotes} note{folderNotes === 1 ? '' : 's'} go to Recently Deleted for {LIMIT.keepDays} days.
      {:else}The folder is empty.{/if}
    </p>
    <div class="ui-sheet-actions">
      <button class="ui-action-button" type="button" data-cancel onclick={closeSheet}>Cancel</button>
      <button class="ui-action-button ui-action-button--danger" type="button"
        onclick={() => noteAction(folder ? 'delete-folder' : 'forever', sheet.id)}>Delete</button>
    </div>
  {/if}
</dialog>
