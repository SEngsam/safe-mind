(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  const norm = s => String(s).toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

  const toast = text => {
    const el = $('#smToast'); if (!el) return;
    $('.toast-body', el).textContent = text;
    bootstrap.Toast.getOrCreateInstance(el, { delay: 4500 }).show();
  };
  window.smToast = toast;

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-soon]');
    if (!b) return;
    e.preventDefault();
    toast(`${b.dataset.soon}: يعمل بعد ربط الموقع بالخادم.`);
  });

  $$('[data-toggle-pass]').forEach(b => b.addEventListener('click', () => {
    const i = document.getElementById(b.dataset.togglePass), show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    b.setAttribute('aria-pressed', show);
    b.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
    b.querySelector('.bi').className = `bi bi-eye${show ? '-slash' : ''}`;
  }));

  const extraChecks = form => {
    $$('[data-match]', form).forEach(i => {
      const other = document.getElementById(i.dataset.match);
      i.setCustomValidity(i.value && i.value !== other.value ? 'mismatch' : '');
    });
    $$('[data-strong]', form).forEach(i => {
      i.setCustomValidity(i.value.length >= 8 && !(/[A-Za-z\u0600-\u06FF]/.test(i.value) && /\d/.test(i.value)) ? 'weak' : '');
    });
  };

  const safeNext = v => /^[a-z0-9-]+\.html$/.test(v || '') ? v : null;

  $$('.otp').forEach(box => {
    const L = $$('input', box);
    L.forEach((inp, k) => {
      inp.addEventListener('input', () => {
        const d = inp.value.replace(/\D/g, '');
        if (d.length > 1) { d.split('').slice(0, L.length - k).forEach((c, j) => { L[k + j].value = c; }); L[Math.min(k + d.length, L.length - 1)].focus(); return; }
        inp.value = d;
        if (d && L[k + 1]) L[k + 1].focus();
      });
      inp.addEventListener('keydown', e => { if (e.key === 'Backspace' && !inp.value && L[k - 1]) L[k - 1].focus(); });
    });
  });
  $$('[data-resend]').forEach(b => b.addEventListener('click', () => {
    toast('أُرسل رمز جديد (تجريبي).');
    b.disabled = true; let s = 30; const t0 = b.textContent;
    const id = setInterval(() => { b.textContent = `إعادة الإرسال بعد ${--s} ث`; if (!s) { clearInterval(id); b.disabled = false; b.textContent = t0; } }, 1000);
  }));

  $$('form.needs-validation').forEach(form => {
    form.addEventListener('input', () => { if (form.classList.contains('was-validated')) extraChecks(form); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      extraChecks(form);
      const otpErr = $('.otp-error', form);
      if (otpErr) otpErr.hidden = $$('.otp input', form).every(i => /^\d$/.test(i.value));
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        const bad = $(':invalid', form); if (bad) bad.focus();
        return;
      }
      form.classList.remove('was-validated');

      if (form.hasAttribute('data-note')) {
        const ta = $('textarea', form), list = $('[data-notes]');
        if (list) list.insertAdjacentHTML('afterbegin', `<li class="border-start border-3 border-primary ps-3"><time class="small text-body-secondary d-block">الآن</time>${esc(ta.value)}</li>`);
      }

      const role = $('input[name="role"]:checked', form);
      let next = role && role.value === 'spec' ? form.dataset.nextSpec : form.dataset.next;
      if (form.hasAttribute('data-otp')) next = safeNext(new URLSearchParams(location.search).get('next')) || next;
      if (form.dataset.doneMsg) try { sessionStorage.setItem('sm-msg', form.dataset.doneMsg); } catch { }
      if (next) { location.href = next; return; }

      const modal = form.closest('.modal');
      if (modal) bootstrap.Modal.getOrCreateInstance(modal).hide();
      toast(form.dataset.done || 'تم.');
      form.reset();
    });
  });
  try { const m = sessionStorage.getItem('sm-msg'); if (m) { sessionStorage.removeItem('sm-msg'); addEventListener('load', () => toast(m)); } } catch { }

  const WHEN = { now: 0, today: 1, tom: 2 }, reapply = {};
  $$('[data-list]').forEach(list => {
    const key = list.dataset.list, mode = list.dataset.filterMode || 'status';
    const items = $$('[data-item]', list);
    items.forEach((el, i) => { el.dataset.order = i; });
    const search = $(`[data-search="${key}"]`), chipBox = $(`[data-chips="${key}"]`), filter = $(`[data-filter="${key}"]`), sort = $(`[data-sort="${key}"]`);
    const count = $(`[data-count="${key}"]`), empty = $(`[data-empty="${key}"]`);
    let chip = '';
    const apply = () => {
      const q = norm(search ? search.value.trim() : '');
      let shown = 0;
      items.forEach(el => {
        const d = el.dataset;
        let ok = norm(`${d.name || ''} ${d.text || ''}`).includes(q);
        if (ok && chip) ok = mode === 'cat' ? d.cat === chip : mode === 'regex' ? new RegExp(chip).test(d.text) : d.status === chip;
        if (ok && filter && filter.value) ok = d.status === filter.value;
        el.classList.toggle('d-none', !ok);
        if (ok) shown++;
      });
      if (sort) {
        const by = sort.value, n = (el, k) => parseFloat(el.dataset[k]);
        const cmp = by === 'rate' || by === 'years' || by === 'sessions' ? (a, b) => n(b, by) - n(a, by)
          : by === 'when' ? (a, b) => WHEN[a.dataset.when] - WHEN[b.dataset.when]
          : by === 'name' ? (a, b) => a.dataset.name.localeCompare(b.dataset.name, 'ar')
          : by === 'low' ? (a, b) => n(a, 'low') - n(b, 'low')
          : (a, b) => a.dataset.order - b.dataset.order;
        [...items].sort(cmp).forEach(el => list.appendChild(el));
      }
      if (count) count.textContent = `عرض ${shown} من ${items.length}`;
      if (empty) empty.classList.toggle('d-none', shown > 0);
    };
    if (search) search.addEventListener('input', apply);
    if (filter) filter.addEventListener('change', apply);
    if (sort) sort.addEventListener('change', apply);
    if (chipBox) chipBox.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', chipBox).forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
      chip = b.dataset.value; apply();
    });
    reapply[key] = apply;
    apply();
  });

  let favs = []; try { favs = JSON.parse(localStorage.getItem('sm-favs')) || []; } catch { }
  const paintFav = b => { const on = favs.includes(b.dataset.fav); b.setAttribute('aria-pressed', on); b.querySelector('.bi').className = `bi bi-heart${on ? '-fill' : ''}`; };
  $$('[data-fav]').forEach(b => {
    paintFav(b);
    b.addEventListener('click', () => {
      const id = b.dataset.fav;
      favs = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id];
      try { localStorage.setItem('sm-favs', JSON.stringify(favs)); } catch { }
      $$(`[data-fav="${id}"]`).forEach(paintFav);
      toast(favs.includes(id) ? 'أُضيف إلى المفضلة.' : 'أُزيل من المفضلة.');
    });
  });

  const docModal = $('#docModal');
  if (docModal) docModal.addEventListener('show.bs.modal', e => {
    const card = e.relatedTarget.closest('[data-item]'), img = $('img', card);
    $('[data-m="img"]', docModal).src = img.src;
    $('[data-m="name"]', docModal).textContent = $('h3', card).textContent;
    $('[data-m="role"]', docModal).textContent = $('h3 + p', card).textContent;
    $('[data-m="tags"]', docModal).innerHTML = $$('.badge.fw-medium', card).map(t => t.outerHTML).join('');
    $('[data-m="meta"]', docModal).innerHTML = `<i class="bi bi-briefcase"></i> ${esc(card.dataset.years)} سنوات خبرة &nbsp; <i class="bi bi-star-fill text-warning"></i> ${esc(card.dataset.rate)}`;
  });

  const artModal = $('#artModal');
  if (artModal) artModal.addEventListener('show.bs.modal', e => {
    const a = e.relatedTarget;
    $('[data-m="img"]', artModal).src = a.dataset.artImg;
    $('[data-m="title"]', artModal).textContent = a.textContent;
    $('[data-m="meta"]', artModal).textContent = a.dataset.artMeta;
    $('[data-m="text"]', artModal).textContent = a.dataset.artText;
  });

  $$('[data-range-out]').forEach(o => { const r = document.getElementById(o.dataset.rangeOut); r.addEventListener('input', () => { o.textContent = r.value; }); });

  const now = () => new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
  $$('[data-chat]').forEach(form => {
    const log = form.closest('.chat-card').querySelector('.chat-body'), inp = $('input', form);
    const add = (w, t) => { log.insertAdjacentHTML('beforeend', `<div class="msg ${w}"><p>${esc(t)}</p><time>${now()}</time></div>`); log.scrollTop = log.scrollHeight; };
    log.scrollTop = log.scrollHeight;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const t = inp.value.trim(); if (!t) return;
      add('out', t); inp.value = '';
      setTimeout(() => add('in', 'شكرًا لمشاركتك. (رد تجريبي: الردود الحقيقية تعمل بعد ربط الموقع بالخادم)'), 900);
    });
    $$('[data-say]').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.say; form.requestSubmit(); }));
  });

  const br = $('#breathe');
  if (br) {
    let id;
    br.addEventListener('shown.bs.modal', () => {
      const t = $('[data-breathe-text]', br); let inhale = true;
      t.textContent = 'شهيق... 4 ثوانٍ';
      id = setInterval(() => { inhale = !inhale; t.textContent = inhale ? 'شهيق... 4 ثوانٍ' : 'زفير... 4 ثوانٍ'; }, 4000);
    });
    br.addEventListener('hidden.bs.modal', () => clearInterval(id));
  }

  const cm = $('#confirmModal');
  if (cm) {
    let src; const form = $('form', cm), reason = $('[data-c="reason"]', cm), ta = $('textarea', cm);
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-confirm]'); if (!b) return;
      src = b;
      $('[data-c="title"]', cm).textContent = b.dataset.confirm;
      $('[data-c="text"]', cm).textContent = b.dataset.confirmText || '';
      const ok = $('[data-c="ok"]', cm); ok.textContent = b.dataset.confirmOk || 'تأكيد'; ok.className = `btn btn-${b.dataset.confirmTone || 'primary'}`;
      const needReason = 'reason' in b.dataset; reason.hidden = !needReason; ta.required = needReason; ta.value = '';
      form.classList.remove('was-validated');
      bootstrap.Modal.getOrCreateInstance(cm).show();
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!form.checkValidity()) { form.classList.add('was-validated'); ta.focus(); return; }
      bootstrap.Modal.getInstance(cm).hide();
      const item = src.closest('[data-item]'), d = src.dataset;
      if (item && d.setStatus) {
        item.dataset.status = d.setStatus;
        const bd = $('[data-status-badge]', item);
        if (bd) { bd.textContent = d.setLabel; bd.className = `badge rounded-pill text-bg-${d.setTone}-soft`; }
        if (d.setStatus === 'approved' || d.setStatus === 'rejected') $$('[data-set-status="approved"],[data-set-status="rejected"]', item).forEach(x => x.remove());
        const list = item.closest('[data-list]'); if (list && reapply[list.dataset.list]) reapply[list.dataset.list]();
      }
      toast(d.doneMsg || 'تم.');
    });
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-view]'); if (!b) return;
    const view = $(b.dataset.view); if (!view) return;
    $$('[data-view]', b.parentElement).forEach(x => x.classList.toggle('active', x === b));
    Object.entries(b.dataset).forEach(([k, v]) => {
      if (!k.startsWith('v') || k === 'view') return;
      const el = $(`[data-v="${k[1].toLowerCase() + k.slice(2)}"]`, view);
      if (el) el.textContent = v;
    });
  });

  $$('[data-copy]').forEach(b => b.addEventListener('click', () => {
    navigator.clipboard.writeText(b.dataset.copy).then(() => toast('تم نسخ ملخص التقرير.'), () => toast('تعذر النسخ من هذا المتصفح.'));
  }));
})();
document.querySelectorAll('.dash-search').forEach(f => f.addEventListener('submit', e => { e.preventDefault(); window.smToast('البحث داخل اللوحة: يعمل بعد ربط الموقع بالخادم.'); }));
