// 단단TCS ERP 화면 동작 (의존성 없음)
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // 왼쪽 메뉴: 좁은 화면에서는 서랍으로 열고 닫는다
  const side = $('#side'), scrim = $('#scrim'), menuBtn = $('#menu-btn');
  if (side && menuBtn) {
    const narrow = matchMedia('(max-width: 899px)');
    const set = open => {
      side.classList.toggle('is-open', open);
      scrim.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) $('a', side)?.focus(); else if (document.activeElement && side.contains(document.activeElement)) menuBtn.focus();
    };
    const sync = () => { if (narrow.matches && !side.classList.contains('is-open')) side.setAttribute('inert', ''); else side.removeAttribute('inert'); };
    menuBtn.addEventListener('click', () => { side.removeAttribute('inert'); set(true); });
    scrim.addEventListener('click', () => { set(false); sync(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && side.classList.contains('is-open')) { set(false); sync(); } });
    narrow.addEventListener('change', () => { set(false); sync(); });
    sync();
  }

  // 가로 스크롤 탭: 오른쪽에 더 있으면 끝 페이드
  $$('.tabs-wrap').forEach(w => {
    const t = $('.tabs', w);
    const upd = () => w.classList.toggle('has-more', t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
    t.addEventListener('scroll', upd, { passive: true });
    new ResizeObserver(upd).observe(t);
    $('[aria-current]', t)?.scrollIntoView({ block: 'nearest', inline: 'center' });
  });

  // 주문 보드: 휴대폰에서 옆으로 넘길 때 지금 보고 있는 칸 표시
  $$('.board').forEach(b => {
    const dots = b.nextElementSibling?.classList.contains('dots') ? b.nextElementSibling : null;
    if (!dots) return;
    const cols = $$('.board__col', b);
    dots.innerHTML = cols.map(() => '<span></span>').join('');
    const marks = [...dots.children];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) marks.forEach((m, i) => m.classList.toggle('on', cols[i] === e.target));
    }), { root: b, threshold: 0.6 });
    cols.forEach(c => io.observe(c));
  });
  $$('.path-wrap').forEach(p => $('.is-now', p)?.scrollIntoView({ block: 'nearest', inline: 'center' }));

  // 아래 고정 바: 입력 중이거나 페이지 맨 끝(버튼·합계와 겹침)에서는 숨김
  const bar = $('.tabbar');
  const end = $('#page-end');
  if (bar && end) {
    let typing = false, atEnd = false;
    const upd = () => bar.classList.toggle('is-hidden', typing || atEnd);
    new IntersectionObserver(([e]) => { atEnd = e.isIntersecting && document.documentElement.scrollHeight > innerHeight + 80; upd(); }, { rootMargin: '0px 0px -10px 0px' }).observe(end);
    document.addEventListener('focusin', e => { if (e.target.matches('input,textarea,select')) { typing = true; upd(); } });
    document.addEventListener('focusout', () => { typing = false; upd(); });
  }

  // 제출 중복 방지 + 로딩 표시
  document.addEventListener('submit', e => {
    const f = e.target;
    if (f.dataset.confirm && !window.confirm(f.dataset.confirm)) { e.preventDefault(); return; }
    const b = e.submitter || $('button[type=submit],button:not([type])', f);
    if (f.dataset.busy) { e.preventDefault(); return; }
    f.dataset.busy = '1';
    b?.classList.add('is-loading');
  });
  // 뒤로 가기로 돌아왔을 때 잠긴 버튼 풀기
  addEventListener('pageshow', () => $$('form[data-busy]').forEach(f => { delete f.dataset.busy; $$('.is-loading', f).forEach(b => b.classList.remove('is-loading')); }));

  // 선택에 따라 입력 칸 보이기 (data-show-when="필드이름=값")
  $$('[data-show-when]').forEach(el => {
    const [name, val] = el.dataset.showWhen.split('=');
    const src = $(`[name="${name}"]`, el.closest('form') || document);
    if (!src) return;
    const upd = () => { el.hidden = src.value !== val; };
    src.addEventListener('change', upd); upd();
  });

  // 주소·토큰 복사
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); const t = b.textContent; b.textContent = '복사됨'; setTimeout(() => { b.textContent = t; }, 1400); } catch { /* 복사 권한 없음: 글자를 직접 선택해 복사 */ }
  }));

  // 실을 목록: 표시한 줄을 이 기기에 기억(화면을 닫았다 열어도 유지). 저장이 막힌 브라우저에서는 그냥 체크만 된다.
  $$('[data-pick]:not(:disabled)').forEach(c => {
    const key = 'pick:' + c.dataset.pick;
    try { c.checked = localStorage.getItem(key) === '1'; } catch { /* 저장소 사용 불가 */ }
    c.addEventListener('change', () => { try { c.checked ? localStorage.setItem(key, '1') : localStorage.removeItem(key); } catch { /* 저장소 사용 불가 */ } });
  });

  // 사진 고르기: 고른 뒤 버튼 글자를 바꿔 알려 준다
  $$('[data-file]').forEach(i => i.addEventListener('change', () => {
    const wrap = i.closest('.file'), label = $('[data-file-label]', wrap);
    wrap.classList.toggle('has-file', i.files.length > 0);
    if (label) label.textContent = i.files.length ? '사진 선택됨' : (label.dataset.orig || label.textContent);
  }));
  $$('[data-file-label]').forEach(l => { l.dataset.orig = l.textContent; });

  // 기사 이름을 고르면 지난번 연락처·차량번호를 채운다
  $$('[data-driver]').forEach(i => i.addEventListener('change', () => {
    const o = $$('option', document.getElementById(i.getAttribute('list')) || document).find(x => x.value === i.value);
    if (!o) return;
    const f = i.closest('form'), ph = $('[name=driver_phone]', f), pl = $('[name=plate]', f);
    if (ph && !ph.value) ph.value = o.dataset.phone || '';
    if (pl && !pl.value) pl.value = o.dataset.plate || '';
  }));

  // 반납 입력: 남은 수량을 전부 반납 칸에 채운다(다시 누르면 비움)
  $$('[data-fill-all]').forEach(b => b.addEventListener('click', () => {
    const inputs = $$('input[data-max]', document.querySelector(b.dataset.fillAll) || document);
    const filled = inputs.every(i => i.value === i.dataset.max);
    inputs.forEach(i => { i.value = filled ? '' : i.dataset.max; });
    b.textContent = filled ? '전량 반납으로 채우기' : '반납 수량 비우기';
  }));

  // 공정표: 처음 열 때 오늘 선이 보이도록 가로 위치 맞춤
  const g = $('.gantt');
  const today = $('.g-today', g || document);
  if (g && today && g.scrollWidth > g.clientWidth) {
    const label = parseFloat(getComputedStyle(g).getPropertyValue('--label-w')) || 0;
    g.scrollLeft = Math.max(0, today.offsetLeft + label - g.clientWidth * 0.7);
  }
})();
