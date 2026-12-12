<script>
  import {
    app, canDeleteFolder, choose, folderName, foldersShown, groups, newNote, openAlert, openRowMenu, placeTitle, refresh,
    search, searching, toggleFolders, visible,
  } from './notes.svelte.js';
  import { LIMIT, rowTime } from './note.js';

  let deleted = $derived(app.loc.kind === 'deleted');
  let crossFolder = $derived(app.loc.kind === 'all' || searching());
  let shownNotes = $derived(visible());
  let swipe = null;

  const label = (note, time, folder) =>
    [note.title, time, note.preview, folder && 'in ' + folder, note.pinned && 'pinned'].filter(Boolean).join(', ');

  function menu(event, id) {
    if (deleted) return;
    event.preventDefault();
    openRowMenu(id);
  }
  function swipeStart(event, id) {
    if (event.pointerType === 'touch') swipe = { pointer: event.pointerId, id, x: event.clientX, y: event.clientY };
  }
  function swipeEnd(event) {
    if (swipe?.pointer !== event.pointerId) return;
    const start = swipe;
    swipe = null;
    if (start.x - event.clientX > 48 && Math.abs(start.y - event.clientY) < 28 && !deleted) openRowMenu(start.id);
  }
</script>

<section id="notes" class="ui-workspace-list ui-workspace-pane" aria-labelledby="list-title" data-testid="notes-list"
  inert={(!app.docked && app.foldersOpen) || (!app.wide && app.pane === 'note')}>
  <header class="ui-title-bar ui-title-bar--centered">
    <button id="folders-open" class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-toggle" type="button" aria-label="Show Folders"
      aria-controls="folders" aria-expanded={foldersShown()} data-testid="notes-folders-open" onclick={toggleFolders}>
      <ui-image-view image="sidebar.left" point-size="19" aria-hidden="true"></ui-image-view>
    </button>
    <h1 id="list-title" class="ui-title-bar-title" tabindex="-1">{placeTitle()}</h1>
    {#if !app.loadFailed && canDeleteFolder()}
      <div class="ui-title-bar-actions">
        <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="Delete folder" data-testid="notes-delete-folder"
          onclick={() => openAlert('deleteFolder', app.loc.id)}>
          <ui-image-view image="trash" point-size="19" aria-hidden="true"></ui-image-view>
        </button>
      </div>
    {/if}
  </header>
  {#if !deleted && !app.loadFailed}
    <div class="ui-list-header">
      <ui-search-text-field appearance="capsule" placeholder="Search all notes" accessibility-label="Search notes"
        autocapitalization-type="none" autocorrection-type="no" text={app.query} data-testid="notes-search"
        oneditingChanged={event => search(event.detail.text)}></ui-search-text-field>
    </div>
  {/if}
  <div class="ui-workspace-scroll notes" data-testid="notes-scroll">
    {#if app.loadFailed}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="exclamationmark.triangle" text="Notes Didn’t Load"
        secondary-text="Notes couldn’t be reached. Check your connection, then try again." role="alert" data-testid="notes-load-failed">
        <ui-button configuration="filled" title="Try Again" data-testid="notes-retry" onprimaryActionTriggered={() => refresh()}></ui-button>
      </ui-content-unavailable-view>
    {:else if shownNotes.length}
      {#if searching()}<p class="ui-section-footer">Results from all folders</p>{/if}
      {#each groups() as group (group.heading)}
        <section class="ui-section" aria-label={group.heading}>
          <h2 class="ui-section-header ui-list-secondary">{group.heading}</h2>
          <ul class="ui-list ui-list--grouped ui-list--grouped-media">
            {#each group.notes as note (note.id)}
              {@const time = rowTime(note.edited)}
              {@const folder = crossFolder ? folderName(note.folder) : ''}
              <li>
                <button class="ui-list-row ui-list-row--media note-row" type="button" aria-current={note.id === app.selected}
                  aria-label={label(note, time, folder)} data-testid={'notes-note-' + note.id}
                  onclick={() => choose(note.id)} oncontextmenu={event => menu(event, note.id)}
                  onpointerdown={event => swipeStart(event, note.id)} onpointerup={swipeEnd}
                  onpointercancel={() => { swipe = null; }}>
                  <span class="ui-list-content">
                    <span class="ui-list-headline">
                      <span class="ui-list-title">{note.title}</span>
                      {#if note.pinned}<ui-image-view image="pin.fill" point-size="13" aria-hidden="true"></ui-image-view>{/if}
                    </span>
                    <span class="ui-list-subtitle ui-list-secondary">{note.preview}</span>
                    <span class="ui-list-footnote ui-list-secondary">
                      <span>{time}</span>
                      {#if folder}
                        <ui-image-view image="folder" point-size="13" tint-color="currentColor" aria-hidden="true"></ui-image-view>
                        <span>{folder}</span>
                      {/if}
                    </span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
      {#if deleted}<p class="ui-section-footer list-foot">Deleted notes are removed after {LIMIT.keepDays} days.</p>{/if}
    {:else if searching()}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="magnifyingglass" text="No Results"
        secondary-text={'No note says “' + app.query + '”.'}></ui-content-unavailable-view>
    {:else if deleted}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="trash" text="No Deleted Notes"
        secondary-text={'Notes you delete are kept here for ' + LIMIT.keepDays + ' days.'}></ui-content-unavailable-view>
    {:else}
      <ui-content-unavailable-view layout="compact" heading-level="2" image="doc.plaintext" text="No Notes"
        secondary-text="Notes you write appear here.">
        <ui-button configuration="filled" title="New Note" data-testid="notes-empty-compose" onprimaryActionTriggered={() => newNote()}></ui-button>
      </ui-content-unavailable-view>
    {/if}
  </div>
  {#if !app.loadFailed}
    <footer class="ui-workspace-pane-foot ui-workspace-pane-foot--compact-floating" data-testid="notes-toolbar">
      <span class="ui-toolbar-capsule ui-toolbar-icon--glass" data-testid="notes-count">
        {shownNotes.length} Note{shownNotes.length === 1 ? '' : 's'}
      </span>
      {#if !deleted}
        <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="New Note" data-testid="notes-compose"
          onclick={() => newNote()}>
          <ui-image-view image="square.and.pencil" point-size="19" aria-hidden="true"></ui-image-view>
        </button>
      {/if}
    </footer>
  {/if}
</section>
