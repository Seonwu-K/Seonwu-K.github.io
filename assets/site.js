(() => {
  // ---- HTML diagrams: scale the fixed-size canvas to the frame width ----
  function fitDiagrams(scope) {
    (scope || document).querySelectorAll('.dg').forEach(dg => {
      const w = parseFloat(dg.style.getPropertyValue('--w'));
      if (dg.clientWidth) dg.style.setProperty('--k', String(dg.clientWidth / w));
    });
  }
  window.fitDiagrams = fitDiagrams;
  const dgObserver = 'ResizeObserver' in window ? new ResizeObserver(entries => entries.forEach(en => {
    const dg = en.target, w = parseFloat(dg.style.getPropertyValue('--w'));
    if (en.contentRect.width) dg.style.setProperty('--k', String(en.contentRect.width / w));
  })) : null;
  function watchDiagrams(scope) { (scope || document).querySelectorAll('.dg').forEach(dg => { dgObserver ? dgObserver.observe(dg) : fitDiagrams(scope); }); }
  watchDiagrams();
  document.addEventListener('toggle', e => { if (e.target.open) fitDiagrams(e.target); }, true);
  // ---- theme switch ----
  const root = document.documentElement;
  const sw = document.querySelector('.theme-switch');
  function syncSwitch() {
    if (sw) sw.setAttribute('aria-checked', String(root.dataset.theme !== 'light'));
  }
  syncSwitch();
  if (sw) sw.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', root.dataset.theme);
    syncSwitch();
  });

  // ---- jump to a card and highlight it ----
  document.querySelectorAll('[data-focus]').forEach(a => a.addEventListener('click', e => {
    const el = document.getElementById(a.dataset.focus);
    if (!el) return;
    e.preventDefault();
    if (window.__showExp && el.closest('.commit')) window.__showExp(el);
    for (let d = el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  }));

  // ---- top bar + section dots: active section and scroll progress ----
  const links = [...document.querySelectorAll('.toc a')];
  const dotLinks = [...document.querySelectorAll('.dots a')];
  const sections = dotLinks.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  const progress = document.querySelector('.progress');
  let ticking = false;
  let lastId = null;
  function update() {
    ticking = false;
    let idx = 0;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= innerHeight * 0.35) idx = i; });
    const max = document.documentElement.scrollHeight - innerHeight;
    if (scrollY >= max - 4) idx = sections.length - 1;
    const id = sections[idx] && sections[idx].id;
    links.forEach(a => {
      const on = a.getAttribute('href') === '#' + id;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    // on narrow screens the menu scrolls sideways: keep the active item in view
    if (id !== lastId) {
      lastId = id;
      const a = links.find(l => l.getAttribute('href') === '#' + id);
      const bar = a && a.closest('.toc');
      if (bar && bar.scrollWidth > bar.clientWidth + 1) {
        const ar = a.getBoundingClientRect(), br = bar.getBoundingClientRect();
        bar.scrollTo({ left: bar.scrollLeft + ar.left - br.left - (bar.clientWidth - ar.width) / 2 });
      }
    }
    dotLinks.forEach((a, i) => a.classList.toggle('active', i === idx));
    if (progress) progress.style.setProperty('--p', String(max > 0 ? Math.min(1, scrollY / max) : 0));
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();

  // ---- shared panel transition: old content fades up and out while the new one
  //      rises in, and the container height eases between the two ----
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  function settle(el) {
    if (el.dataset.leaving) { el.hidden = true; delete el.dataset.leaving; }
    el.getAnimations().forEach(a => a.cancel());
    ['position', 'top', 'left', 'width', 'margin', 'pointerEvents'].forEach(k => { el.style[k] = ''; });
  }
  function morph(box, all, ins, opts = {}) {
    all.forEach(settle);
    box.getAnimations().forEach(a => a.cancel());
    const outs = all.filter(el => !el.hidden && !ins.includes(el));
    if (reduce.matches || !box.animate || box.hidden && !ins.length) {
      outs.forEach(el => { el.hidden = true; });
      ins.forEach(el => { el.hidden = false; });
      if (opts.before) opts.before();
      if (opts.after) opts.after();
      return;
    }
    const wasHidden = box.hidden;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    box.hidden = false;
    const h0 = wasHidden ? 0 : box.offsetHeight;
    const cr = box.getBoundingClientRect();
    outs.forEach(el => {
      const r = el.getBoundingClientRect();
      Object.assign(el.style, { position: 'absolute', top: (r.top - cr.top) + 'px', left: (r.left - cr.left) + 'px', width: r.width + 'px', margin: '0', pointerEvents: 'none' });
      el.dataset.leaving = '1';
    });
    ins.forEach(el => { el.hidden = false; });
    if (opts.before) opts.before();
    const h1 = ins.length ? box.offsetHeight : 0;
    const dur = 420;
    box.animate([{ height: h0 + 'px', overflow: 'hidden' }, { height: h1 + 'px', overflow: 'hidden' }], { duration: dur, easing: EASE })
      .onfinish = () => { if (!ins.length) box.hidden = true; if (opts.after) opts.after(); };
    outs.forEach(el => {
      el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })
        .onfinish = () => settle(el);
    });
    const delay = outs.length ? 120 : 0;
    ins.forEach(el => {
      el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay, easing: EASE, fill: 'backwards' });
      if (opts.stagger) el.querySelectorAll(opts.stagger).forEach((li, k) => li.animate([{ opacity: 0, transform: 'translateX(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, delay: delay + 80 + k * 55, easing: 'ease-out', fill: 'backwards' }));
    });
  }

  // ---- dialogs: rise in on open, fade out on close (buttons, backdrop and Esc) ----
  function openDialog(dlg) {
    dlg.classList.remove('closing');
    dlg.showModal();
    if (!reduce.matches && dlg.animate) dlg.animate([{ opacity: 0, transform: 'translateY(14px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
  }
  function closeDialog(dlg) {
    if (!dlg.open || dlg.classList.contains('closing')) return;
    if (reduce.matches || !dlg.animate) { dlg.close(); return; }
    dlg.classList.add('closing');
    const an = dlg.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(8px) scale(.99)' }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
    an.onfinish = () => { dlg.close(); dlg.classList.remove('closing'); an.cancel(); };
  }
  document.querySelectorAll('dialog').forEach(dlg => dlg.addEventListener('cancel', e => { e.preventDefault(); closeDialog(dlg); }));

  // ---- experience: vertical tabs with a sliding bar and animated swap ----
  document.querySelectorAll('#history ol.gitlog').forEach(log => {
    const items = [...log.children].filter(li => li.classList.contains('commit'));
    if (items.length < 2) return;
    const box = document.createElement('div');
    box.className = 'exp';
    const list = document.createElement('div');
    list.className = 'exp-tabs';
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', '경력과 활동');
    list.dataset.expTabs = '';
    const bar = document.createElement('span');
    bar.className = 'exp-bar';
    bar.setAttribute('aria-hidden', 'true');
    list.appendChild(bar);
    log.parentNode.insertBefore(box, log);
    box.append(list, log);
    const tabs = items.map((li, i) => {
      const meta = li.querySelector('.commit-meta');
      const kind = (meta.querySelector('.branch') || {}).textContent || '';
      const date = (meta.querySelectorAll('span')[1] || {}).textContent || '';
      const b = document.createElement('button');
      b.type = 'button';
      b.id = li.id + '-tab';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', li.id);
      b.dataset.kind = kind.trim();
      b.innerHTML = '<span class="k" aria-hidden="true"></span><span class="t"></span><span class="d"></span>';
      b.querySelector('.t').textContent = li.dataset.tab || li.querySelector('h3').textContent;
      b.querySelector('.d').textContent = date.replace(/\s*\(.*\)/, '');
      li.setAttribute('role', 'tabpanel');
      li.setAttribute('aria-labelledby', b.id);
      list.appendChild(b);
      return b;
    });
    let cur = -1;
    function moveBar() {
      const t = tabs[cur]; if (!t) return;
      if (getComputedStyle(list).flexDirection === 'row') {
        bar.style.height = '2px'; bar.style.width = t.offsetWidth + 'px';
        bar.style.transform = `translateX(${t.offsetLeft}px)`;
      } else {
        bar.style.width = '2px'; bar.style.height = t.offsetHeight + 'px';
        bar.style.transform = `translateY(${t.offsetTop}px)`;
      }
    }
    function show(i, opts = {}) {
      if (i === cur) return;
      const next = items[i];
      cur = i;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      moveBar();
      if (opts.focus) tabs[i].focus();
      if (tabs[i].scrollIntoView && getComputedStyle(list).flexDirection === 'row') list.scrollTo({ left: tabs[i].offsetLeft - 24, behavior: reduce.matches ? 'auto' : 'smooth' });
      if (opts.instant) { items.forEach(li => { settle(li); li.hidden = li !== next; }); return; }
      morph(log, items, [next], { stagger: ':scope > ul > li' });
    }
    tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
    list.addEventListener('keydown', e => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (e.key in keys) { e.preventDefault(); show((cur + keys[e.key] + tabs.length) % tabs.length, { focus: true }); }
      else if (e.key === 'Home') { e.preventDefault(); show(0, { focus: true }); }
      else if (e.key === 'End') { e.preventDefault(); show(tabs.length - 1, { focus: true }); }
    });
    addEventListener('resize', moveBar);
    show(0, { instant: true });
    window.__showExp = el => { const i = items.indexOf(el.closest('.commit')); if (i >= 0) show(i, { instant: true }); };
  });

  // ---- ways of working: titles as tabs on the left, the chosen case on the right ----
  document.querySelectorAll('#about .principles').forEach(box => {
    const items = [...box.querySelectorAll(':scope > .principle')];
    if (items.length < 2) return;
    const wrap = document.createElement('div');
    wrap.className = 'ways';
    const list = document.createElement('div');
    list.className = 'ways-tabs';
    list.setAttribute('role', 'tablist');
    list.setAttribute('aria-label', '일하는 방식');
    list.dataset.waysTabs = '';
    const bar = document.createElement('span');
    bar.className = 'ways-bar';
    bar.setAttribute('aria-hidden', 'true');
    list.appendChild(bar);
    box.parentNode.insertBefore(wrap, box);
    wrap.append(list, box);
    const tabs = items.map((el, i) => {
      el.id = el.id || 'way-' + (i + 1);
      const b = document.createElement('button');
      b.type = 'button';
      b.id = el.id + '-tab';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', el.id);
      b.textContent = (el.querySelector('.k') || el.querySelector('h3')).textContent;
      el.setAttribute('role', 'tabpanel');
      el.setAttribute('aria-labelledby', b.id);
      list.appendChild(b);
      return b;
    });
    let cur = -1;
    const row = () => getComputedStyle(list).flexDirection === 'row';
    function moveBar() {
      const t = tabs[cur]; if (!t) return;
      if (row()) { bar.style.height = '2px'; bar.style.width = t.offsetWidth + 'px'; bar.style.transform = `translateX(${t.offsetLeft}px)`; }
      else { bar.style.width = '2px'; bar.style.height = t.offsetHeight + 'px'; bar.style.transform = `translateY(${t.offsetTop}px)`; }
    }
    function show(i, opts = {}) {
      if (i === cur) return;
      cur = i;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === i)); t.tabIndex = j === i ? 0 : -1; });
      moveBar();
      if (opts.focus) tabs[i].focus();
      if (row()) list.scrollTo({ left: tabs[i].offsetLeft - 24, behavior: reduce.matches ? 'auto' : 'smooth' });
      if (opts.instant) { items.forEach(el => { settle(el); el.hidden = el !== items[i]; }); return; }
      morph(box, items, [items[i]]);
    }
    tabs.forEach((t, i) => t.addEventListener('click', () => show(i)));
    list.addEventListener('keydown', e => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (e.key in keys) { e.preventDefault(); show((cur + keys[e.key] + tabs.length) % tabs.length, { focus: true }); }
      else if (e.key === 'Home') { e.preventDefault(); show(0, { focus: true }); }
      else if (e.key === 'End') { e.preventDefault(); show(tabs.length - 1, { focus: true }); }
    });
    addEventListener('resize', moveBar);
    show(0, { instant: true });
  });

  // ---- reveal blocks as they scroll into view ----
  if ('IntersectionObserver' in window && !reduce.matches) {
    const targets = document.querySelectorAll('main > section:not(.hero) .sec-head, .profile, .svc-grid, .ways, .proj, .exp, .award-card, .skill-card, .certs, .contact');
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    targets.forEach(el => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('reveal'); io.observe(el);
    });
  }

  // ---- project tabs: collapsed until a tab is picked; "전체보기" shows every panel ----
  document.querySelectorAll('[data-proj-tabs]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const ids = t => t.getAttribute('aria-controls').split(' ');
    const panels = [...new Set(tabs.flatMap(ids))].map(id => document.getElementById(id));
    const wrap = panels[0].parentElement;
    function show(tab, focus) {
      tabs.forEach(t => {
        t.setAttribute('aria-selected', String(t === tab));
        t.tabIndex = t === (tab || tabs[0]) ? 0 : -1;
      });
      const open = tab ? ids(tab) : [];
      const ins = panels.filter(p => open.includes(p.id));
      morph(wrap, panels, ins, { before: () => { wrap.classList.toggle('all', open.length > 1); if (tab) fitDiagrams(wrap); } });
      if (focus) (tab || tabs[0]).focus();
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => show(tab.getAttribute('aria-selected') === 'true' ? null : tab));
      tab.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); show(tabs[j], true); }
      });
    });
    const collapse = wrap.querySelector('[data-collapse]');
    if (collapse) collapse.addEventListener('click', () => {
      show(null, true);
      list.scrollIntoView({ block: 'nearest' });
    });
  });

  // ---- tabs (ARIA tabs pattern) ----
  document.querySelectorAll('[role="tablist"]:not([data-proj-tabs]):not([data-exp-tabs]):not([data-ways-tabs])').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    function select(tab, focus) {
      if (tab.getAttribute('aria-selected') === 'true') { if (focus) tab.focus(); return; }
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
      const next = document.getElementById(tab.getAttribute('aria-controls'));
      morph(next.parentElement, panels, [next], { before: () => fitDiagrams(next) });
      if (focus) tab.focus();
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', e => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
  });

  // ---- problem-solving cards: open the full record in a dialog ----
  const caseDialog = document.querySelector('.case-dialog');
  const caseStage = caseDialog && caseDialog.querySelector('.case-stage');
  let lastCard = null;
  function openCase(id) {
    const body = document.getElementById(id);
    if (!body || !caseDialog) return;
    const more = body.closest('details');
    if (more) more.open = true;
    caseStage.innerHTML = '';
    caseStage.append(...[...body.childNodes].map(n => n.cloneNode(true)));
    caseDialog.querySelector('#case-title').textContent = body.dataset.title || '문제 해결 기록';
    const proj = body.closest('.proj'), crumb = caseDialog.querySelector('.case-crumb');
    if (crumb) {
      crumb.hidden = !proj;
      if (proj) {
        crumb.querySelector('b').textContent = proj.querySelector('h3').textContent + ' › 트러블슈팅';
        crumb.querySelector('span').textContent = (proj.querySelector('.sub') || {}).textContent || '';
      }
    }
    caseStage.querySelectorAll('[data-diagram]').forEach(bindDiagram);
    if (window.__bindDgFrame) caseStage.querySelectorAll('.dg-frame').forEach(window.__bindDgFrame);
    document.body.style.overflow = 'hidden';
    openDialog(caseDialog);
    watchDiagrams(caseStage);
    caseStage.scrollTop = 0;
  }
  document.querySelectorAll('.case-card').forEach(card => {
    card.addEventListener('click', () => {
      lastCard = card;
      history.replaceState(null, '', '#' + card.dataset.case);
      openCase(card.dataset.case);
    });
  });
  document.querySelectorAll('[data-jump]').forEach(a => {
    a.addEventListener('click', e => {
      const card = document.querySelector(`.case-card[data-case="${a.dataset.jump}"]`);
      if (!card) return;
      e.preventDefault();
      const panel = card.closest('.proj-panel');
      const tab = panel && document.querySelector(`[data-proj-tabs] [role="tab"][aria-controls="${panel.id}"]`);
      const opened = !tab || tab.getAttribute('aria-selected') === 'true';
      if (!opened) tab.click();
      setTimeout(() => {
        card.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'center' });
        card.focus({ preventScroll: true });
        card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash');
      }, opened ? 80 : 520);
    });
  });
  document.querySelectorAll('[data-open]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      lastCard = document.querySelector(`.case-card[data-case="${a.dataset.open}"]`);
      history.replaceState(null, '', '#' + a.dataset.open);
      openCase(a.dataset.open);
    });
  });
  if (caseDialog) {
    caseDialog.querySelector('[data-close]').addEventListener('click', () => closeDialog(caseDialog));
    caseDialog.addEventListener('click', e => { if (e.target === caseDialog) closeDialog(caseDialog); });
    caseDialog.addEventListener('close', () => {
      document.body.style.overflow = '';
      history.replaceState(null, '', location.pathname);
      if (lastCard) { lastCard.scrollIntoView({ block: 'center' }); lastCard.focus({ preventScroll: true }); }
    });
  }

  // ---- copy email ----
  const toast = document.querySelector('.toast');
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        toast.textContent = '이메일 주소를 복사했습니다';
      } catch {
        toast.textContent = btn.dataset.copy;
      }
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 1600);
    });
  });

  // ---- diagram dialog ----
  const dialog = document.querySelector('.diagram-dialog');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const stage = dialog.querySelector('.diagram-stage');
  const image = stage.querySelector('img');
  const zoom = dialog.querySelector('[data-zoom]');
  function setZoom(on) {
    stage.classList.toggle('zoomed', on);
    zoom.setAttribute('aria-pressed', String(on));
    zoom.textContent = on ? '전체 보기 −' : '확대 +';
    stage.scrollTo(0, 0);
    requestAnimationFrame(() => fitDiagrams(stage));
  }
  const host = document.createElement('div');
  host.className = 'dg-host';
  stage.appendChild(host);
  const count = dialog.querySelector('.shot-count');
  const prevBtn = dialog.querySelector('[data-prev]'), nextBtn = dialog.querySelector('[data-next]');
  let group = [], gi = 0;
  function setNav(on) {
    prevBtn.hidden = nextBtn.hidden = count.hidden = !on;
    dialog.classList.toggle('has-nav', on);
  }
  function showShot(i, dir) {
    gi = (i + group.length) % group.length;
    const fig = group[gi], src = fig.querySelector('img');
    image.src = src.src; image.alt = src.alt;
    dialog.querySelector('h2').textContent = fig.querySelector('.cap').textContent;
    count.textContent = `${gi + 1} / ${group.length}`;
    if (dir && !reduce.matches && image.animate) image.animate([{ opacity: 0, transform: `translateX(${dir * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
  }
  function openDiagram(fig) {
    const dg = fig.querySelector('.dg, .dgx');
    host.replaceChildren();
    if (dg) {
      host.appendChild(dg.cloneNode(true));
      image.hidden = true; image.removeAttribute('src');
      setNav(false);
      stage.classList.add('is-dg');
      dialog.classList.remove('is-shot'); zoom.hidden = false;
      dialog.querySelector('h2').textContent = fig.querySelector('.cap').textContent;
      setZoom(innerWidth < 700 && !!fig.querySelector('.dg'));
      document.body.style.overflow = 'hidden';
      openDialog(dialog);
      fitDiagrams(host);
      return;
    }
    image.hidden = false;
    stage.classList.remove('is-dg');
    const isShot = fig.classList.contains('shot');
    const set = fig.closest('.shots');
    group = isShot && set ? [...set.querySelectorAll('figure.shot')] : [fig];
    setNav(group.length > 1);
    showShot(group.indexOf(fig));
    dialog.classList.toggle('is-shot', isShot);
    zoom.hidden = isShot;
    setZoom(innerWidth < 700 && !isShot);
    document.body.style.overflow = 'hidden';
    openDialog(dialog);
  }
  function bindDiagram(link) {
    link.addEventListener('click', e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openDiagram(link.closest('figure'));
    });
  }
  function bindFrame(frame) {
    frame.setAttribute('tabindex', '0');
    frame.addEventListener('click', e => { if (!e.target.closest('a')) openDiagram(frame.closest('figure')); });
    frame.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDiagram(frame.closest('figure')); } });
  }
  document.querySelectorAll('.dg-frame').forEach(bindFrame);
  window.__bindDgFrame = bindFrame;
  document.querySelectorAll('[data-diagram]').forEach(bindDiagram);
  zoom.addEventListener('click', () => setZoom(!stage.classList.contains('zoomed')));
  prevBtn.addEventListener('click', () => showShot(gi - 1, -1));
  nextBtn.addEventListener('click', () => showShot(gi + 1, 1));
  dialog.addEventListener('keydown', e => {
    if (prevBtn.hidden) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); showShot(gi - 1, -1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); showShot(gi + 1, 1); }
  });
  let touchX = null;
  stage.addEventListener('touchstart', e => { touchX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (touchX === null || prevBtn.hidden) return;
    const dx = e.changedTouches[0].clientX - touchX; touchX = null;
    if (Math.abs(dx) > 48) showShot(gi + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => closeDialog(dialog));
  dialog.addEventListener('click', e => { if (e.target === dialog) closeDialog(dialog); });
  dialog.addEventListener('close', () => { if (!caseDialog || !caseDialog.open) document.body.style.overflow = ''; });
  if (location.hash.startsWith('#log-')) openCase(location.hash.slice(1));
})();

/* ---- PDF 버전: #print 문서 화면 (A4 쪽 단위로 정리한 별도 문서 #pdoc) ---- */
(() => {
  const root = document.documentElement;
  const doc = document.getElementById('pdoc');
  if (!doc) return;
  let bar = null, savedTheme = null, fromPrint = false;
  const pages = [...doc.querySelectorAll('.page')];
  pages.forEach((pg, i) => { const pn = pg.querySelector('.pn'); if (pn) pn.textContent = (i + 1) + ' / ' + pages.length; });
  function makeBar() {
    bar = document.createElement('div');
    bar.className = 'pv-bar';
    bar.innerHTML = '<a href="#">← 웹 화면으로</a><button type="button">PDF로 저장</button>' +
      '<span>인쇄 창에서 대상 "PDF로 저장", 용지 A4, 여백 "없음", "배경 그래픽" 켜기</span>';
    bar.querySelector('button').addEventListener('click', () => window.print());
    bar.querySelector('a').addEventListener('click', e => {
      e.preventDefault();
      history.pushState(null, '', location.pathname + location.search);
      setView(false);
      window.scrollTo(0, 0);
    });
    document.body.prepend(bar);
  }
  function setView(on) {
    if (on === root.classList.contains('pv')) return;
    root.classList.toggle('pv', on);
    doc.hidden = !on;
    if (on) {
      savedTheme = root.dataset.theme; root.dataset.theme = 'light';
      if (!bar) makeBar();
      document.title = '김선우_포트폴리오';
    } else {
      if (savedTheme) root.dataset.theme = savedTheme;
      document.title = '김선우 | 백엔드 개발자 포트폴리오';
    }
  }
  const sync = () => setView(location.hash === '#print');
  window.addEventListener('hashchange', sync);
  window.addEventListener('beforeprint', () => { if (!root.classList.contains('pv')) { fromPrint = true; setView(true); } });
  window.addEventListener('afterprint', () => { if (fromPrint) { fromPrint = false; setView(false); } });
  sync();
  if (location.hash === '#print') window.scrollTo(0, 0);
})();
