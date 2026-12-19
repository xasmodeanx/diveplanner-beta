// JB-065, JB-066. One rehearsal in this document. No notes, link fields
// or saved storage. A group handoff builds only the approved map view.
function createPresenter(options) {
  'use strict';
  const { $, el, show, pool, site } = options;
  const dialog = $('cards'),
    article = dialog.querySelector('article'),
    map = $('cue-map');
  // Keep the cover usable when an older page loads this script.
  const openLink = $('return-private');
  const keep = $('keep-place') || el('button', 'Keep my place', openLink.parentElement, 'outline');
  keep.id = 'keep-place';
  keep.hidden = true;
  openLink.before(keep);
  let saved = null;
  // JB-065. Capture only the current private passage, never the public map's scroll.
  let rememberPassage = null;
  // Keep navigation within a long card distinct from changing topics.
  function more() {
    const available =
      dialog.open &&
      dialog.dataset.view === 'guide' &&
      article.scrollTop + article.clientHeight < article.scrollHeight - 2;
    if (!available && document.activeElement === $('cue-more')) $('cue-next').focus();
    show('cue-more', available);
    $('cue-next').className = available ? 'outline' : 'primary';
  }
  article.onscroll = more;
  $('cue-more').onclick = () => {
    article.scrollTop += Math.max(48, article.clientHeight - 48);
    more();
  };
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(more);
    for (const node of [article, $('cue-lines'), map]) observer.observe(node);
  }
  const toggle = (ids, on) => ids.forEach((id) => show(id, on));
  function cover(review, back) {
    toggle(['show-group', 'cue-more', 'cue-next', 'cue-back', 'end-cards', 'size-cards'], false);
    dialog.dataset.view = 'cover';
    map.replaceChildren();
    $('cue-source').textContent = '';
    $('cue-step').textContent = '';
    $('cue-heading').textContent = review
      ? 'New link received'
      : back
        ? 'Group view closed'
        : saved
          ? 'Rehearsal paused'
          : 'End of rehearsal';
    $('cue-lines').textContent = review
      ? 'Stop sharing your screen before opening the link.' +
        (saved
          ? ' Opening it ends this rehearsal. If you keep your place, reopen the link later from the original message.'
          : '')
      : 'Stop sharing your screen before returning to your private notes.';
    show('keep-place', !!review && !!saved);
    $('return-private').textContent = review ? 'Open link' : 'Return to private briefing';
    show('return-private', true);
    $('return-private').onclick = () => {
      $('return-private').onclick = null;
      if (back) return back();
      rememberPassage = null;
      if (review) {
        saved = null;
        show('keep-place', false);
        show('resume-cards', false);
        $('resume-cards').textContent = '';
      }
      dialog.close();
      if (review) review();
      else (saved ? $('resume-cards') : $('present')).focus();
    };
    dialog.scrollTop = article.scrollTop = 0;
    $('cue-heading').focus();
  }
  // JB-038, JB-066. Replace only the pending callback on a second link.
  // Keeping the outing returns to the pause cover before anything private appears.
  keep.onclick = () => cover();
  function interrupt(review) {
    rememberPassage?.();
    rememberPassage = null;
    cover(review);
  }
  $('size-cards').onclick = () => {
    const large = dialog.classList.toggle('large');
    $('size-cards').setAttribute('aria-pressed', String(large));
  };
  dialog.oncancel = (e) => {
    e.preventDefault();
    if ($('return-private').hidden) $('end-cards').click();
  };
  // Keep exact scroll on an unchanged layout. After reflow, restart
  // the visible passage so the speaker gets the start of the thought.
  const passages = () => [...$('cue-lines').children, map];
  function anchor() {
    const top = article.getBoundingClientRect().top;
    return {
      width: article.clientWidth,
      height: article.scrollHeight,
      passage: passages().findIndex((n) => n.getBoundingClientRect().bottom > top + 8),
    };
  }
  function restore(scroll, mark) {
    const block = mark && passages()[mark.passage];
    const reflow = block && (article.clientWidth !== mark.width || article.scrollHeight !== mark.height);
    article.scrollTop =
      reflow && scroll > 0
        ? article.scrollTop + block.getBoundingClientRect().top - article.getBoundingClientRect().top
        : scroll;
  }
  function prepare({ owner, sequence, source, objective, check }) {
    // Owner reference distinguishes two invitations even with identical
    // meeting text. Source includes scenario and team. No plan is restored.
    const signature = JSON.stringify([source, objective, sequence, pool.value]);
    if (saved && (saved.owner !== owner || saved.signature !== signature)) saved = null;
    function choices() {
      show('resume-cards', !!saved);
      $('resume-cards').textContent = saved ? 'Resume · ' + sequence[saved.page].title : '';
      show('present', true);
      $('present').textContent = saved ? 'Start from the beginning' : 'Show guide cards';
      $('present').className = (saved ? 'outline' : 'primary') + ' wide';
    }
    choices();
    $('resume-cards').onclick = () => {
      if (saved && check()) open(saved);
    };
    $('present').onclick = () => {
      if (check()) open({ page: 0 });
    };
    function open(start) {
      let { page, place, scroll = 0, mark } = start;
      let sharing = false;
      const remember = () => {
        if (!sharing) {
          scroll = article.scrollTop;
          mark = anchor();
        }
        saved = { signature, owner, page, place, scroll, mark };
        choices();
      };
      rememberPassage = remember;
      function focusPassage() {
        (article.scrollTop ? article : $('cue-heading')).focus({ preventScroll: true });
      }
      function render() {
        const { title, lines, say, think, plan, hype, visual } = sequence[page];
        const hasMap = !!objective && !!globalThis.CoveAtlas && (visual || (!say && page === 0));
        dialog.dataset.view = sharing ? 'group' : 'guide';
        $('cue-source').textContent = sharing ? '' : source;
        show('return-private', false);
        show('end-cards', true);
        toggle(['cue-next', 'cue-back', 'size-cards'], !sharing);
        show('show-group', !sharing && !!hasMap && !!visual && !!say);
        $('show-group').textContent = 'Show group · map';
        $('end-cards').textContent = sharing ? 'End group view' : 'Pause & close';
        $('cue-step').textContent = sharing
          ? site.name + ' · Map stops'
          : 'Card ' + (page + 1) + ' of ' + sequence.length + ' · Private';
        $('cue-heading').textContent = title;
        const body = $('cue-lines');
        body.replaceChildren();
        function cue(key, text) {
          const row = el('p', '', body, 'script-' + key);
          el('strong', DiveGuide.cueLabel(key), row);
          el('span', text, row);
        }
        if (sharing) el('p', visual === 'entry' ? site.landmarks : site.route[objective], body);
        else if (say) {
          for (const [key, text] of Object.entries({ think, say, plan, hype })) if (text) cue(key, text);
        } else for (const line of lines) cue(sequence[page].role, line);
        map.replaceChildren();
        if (hasMap) {
          const at = place ?? (visual === 'objective' ? CoveAtlas.destination(objective) : 0);
          CoveAtlas.tour(map, objective, pool.valueAsNumber, at, (n) => (place = n));
        }
        $('cue-back').disabled = !page;
        $('cue-next').textContent = page === sequence.length - 1 ? 'Finish' : 'Next card →';
        dialog.scrollTop = 0;
        if (sharing) article.scrollTop = 0;
        else restore(scroll, mark);
        more();
        if (sharing) $('end-cards').focus();
        // JB-111. A restored passage can be several screens below the heading.
        // Keep the scroll position and focus the named, scrollable article.
        else if (dialog.open) focusPassage();
      }
      $('show-group').onclick = () => {
        scroll = article.scrollTop;
        mark = anchor();
        sharing = true;
        render();
      };
      $('end-cards').onclick = () => {
        if (sharing)
          return cover(null, () => {
            sharing = false;
            render();
          });
        remember();
        rememberPassage = null;
        cover();
      };
      function turn(next) {
        if (next < 0) return;
        if (next === sequence.length) {
          rememberPassage = null;
          saved = null;
          choices();
          return cover();
        }
        page = next;
        place = undefined;
        mark = undefined;
        scroll = 0;
        render();
      }
      $('cue-back').onclick = () => turn(page - 1);
      $('cue-next').onclick = () => turn(page + 1);
      render();
      dialog.showModal();
      dialog.scrollTop = 0;
      restore(scroll, mark);
      more();
      focusPassage();
    }
  }
  return { prepare, interrupt };
}
