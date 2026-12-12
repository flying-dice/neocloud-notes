<script>
  import {
    app, back, bodyKey, fields, openAlert, openNoteMenu, placeTitle, recover, save, saveOnBlur, shown, sizeTitle, titleKey,
    titlePaste, typeFields, updateFields, limitText,
  } from './notes.svelte.js';
  import { editedLine, hhmm, isBlank, longDate, splitNote } from './note.js';

  let page = $state();
  let note = $derived(app.note);
  let deleted = $derived(!!note && note.deleted !== null);
  let reading = $derived(deleted ? splitNote(note.text) : null);
  let stamp = $derived(!note ? '' : deleted
    ? 'Deleted ' + longDate(note.deleted) + ' at ' + hhmm(note.deleted) + ' · ' + editedLine(note.edited)
    : isBlank(shown()) ? '' : longDate(note.edited) + ' at ' + hhmm(note.edited));

  // The fields show the open note; typing changes the draft, so they are only written when the note changes under them.
  $effect(() => { void app.note; void app.draft; updateFields(); });
  // A newly opened note starts at its top.
  let opened;
  $effect(() => {
    const id = app.note?.id;
    if (id !== opened && page) page.scrollTop = 0;
    opened = id;
  });

  function input() {
    typeFields();
    sizeTitle();
  }
</script>

<section id="note" class="ui-workspace-detail ui-workspace-detail--plain ui-workspace-pane" aria-labelledby="detail-title"
  data-testid="notes-detail" inert={(!app.docked && app.foldersOpen) || (!app.wide && app.pane !== 'note')}>
  <header class="ui-title-bar ui-title-bar--centered">
    <button class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-detail-back" type="button" aria-label={'Back to ' + placeTitle()}
      data-testid="notes-back" onclick={() => back()}>
      <ui-image-view image="chevron.backward" point-size="17" symbol-weight="semibold" aria-hidden="true"></ui-image-view>
    </button>
    <h2 id="detail-title" class="ui-title-bar-title" tabindex="-1">Note</h2>
    {#if note}
      <div class="ui-title-bar-actions">
        {#if deleted}
          <button class="ui-action-button" type="button" aria-label="Recover note" data-testid="notes-recover" onclick={() => recover()}>Recover</button>
          <button class="ui-action-button ui-action-button--danger" type="button" aria-label="Delete note forever" data-testid="notes-forever"
            onclick={() => openAlert('forever', note.id)}>Delete</button>
        {:else}
          <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="Note actions" aria-haspopup="dialog"
            data-testid="notes-actions" onclick={openNoteMenu}>
            <ui-image-view image="ellipsis" point-size="19" aria-hidden="true"></ui-image-view>
          </button>
        {/if}
      </div>
    {/if}
  </header>
  <div bind:this={page} class="ui-workspace-scroll note-page">
    {#if app.banner}
      <p class="ui-section-footer ui-section-footer--error" role="alert" data-testid="notes-banner">
        {app.banner}
        <button class="ui-toolbar-back" type="button" onclick={() => save()}>Try Saving Again</button>
      </p>
    {/if}
    {#if stamp}
      <p class="ui-section-footer stamp" aria-label={deleted ? undefined : editedLine(note.edited)}>{stamp}</p>
    {/if}
    {#if limitText()}<p class="ui-section-footer" role="status">{limitText()}</p>{/if}
    <div class="note-text" hidden={!note || deleted}>
      <textarea bind:this={fields.title} class="ui-editor note-title" rows="1" aria-label="Note title" placeholder="Start writing" spellcheck="true"
        onkeydown={titleKey} onpaste={titlePaste} oninput={input} onblur={saveOnBlur}></textarea>
      <textarea bind:this={fields.body} class="ui-editor note-body" aria-label="Note text" spellcheck="true"
        onkeydown={bodyKey} oninput={input} onblur={saveOnBlur}></textarea>
    </div>
    {#if reading}
      <div class="note-text">
        <h3 class="ui-editor note-title">{reading[0]}</h3>
        <div class="ui-editor note-body">{reading[1]}</div>
      </div>
    {/if}
    {#if !note && !app.loadFailed}
      <ui-content-unavailable-view layout="compact" heading-level="3" image="doc.plaintext" text="No Note Selected"
        secondary-text="Pick a note, or start one."></ui-content-unavailable-view>
    {/if}
  </div>
</section>
