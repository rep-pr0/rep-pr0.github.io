(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const topButton = document.querySelector('.to-top');
  const hero = document.querySelector('.hero');
  const ghosts = [...document.querySelectorAll('.ghost')];
  let pending = false;
  function update(){
    if(topButton) topButton.hidden = scrollY < 700;
    if(hero) hero.style.setProperty('--photo-y', !reduced.matches && innerWidth>1000 ? `${Math.min(scrollY*.04,12)}px`:'0px');
    ghosts.forEach(el=>{const box=el.parentElement.getBoundingClientRect();if(box.bottom>0&&box.top<innerHeight){const p=Math.max(0,Math.min(1,(innerHeight-box.top)/(innerHeight+box.height)));el.style.setProperty('--ghost-y',!reduced.matches&&innerWidth>800?`${35-p*70}px`:'0px');}});
    pending=false;
  }
  addEventListener('scroll',()=>{if(!pending){pending=true;requestAnimationFrame(update);}},{passive:true});
  addEventListener('resize',update,{passive:true});
  reduced.addEventListener('change',update);
  topButton?.addEventListener('click',()=>{window.scrollTo({top:0,behavior:reduced.matches?'instant':'smooth'});document.querySelector('.logo')?.focus({preventScroll:true});});
  document.querySelectorAll('.services details').forEach(el=>el.addEventListener('toggle',()=>{if(el.open)document.querySelectorAll(`details[name="${el.name}"]`).forEach(other=>{if(other!==el)other.open=false;});}));
  if('IntersectionObserver'in window){
    const counterObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        counterObserver.unobserve(el);
        const goal = Number(el.dataset.count);
        let start;
        function frame(time) {
          if (reduced.matches) {
            el.textContent = String(goal);
            return;
          }
          start ??= time;
          const progress = Math.min(1, (time - start) / 1000);
          el.textContent = String(Math.round(goal * (1 - (1 - progress) ** 3)));
          if (progress < 1) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
    }, { threshold: .6 });
    document.querySelectorAll('[data-count]').forEach(el => {
      if (!reduced.matches) el.textContent = '0';
      counterObserver.observe(el);
    });
  }
  update();
})();

(() => {
  const track = document.querySelector('.testimonial-list');
  const controls = document.querySelector('.testimonial-controls');
  if (!track || !controls) return;
  const prev = controls.querySelector('.testimonial-prev');
  const next = controls.querySelector('.testimonial-next');
  const items = [...track.children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    prev.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
  }
  function move(direction) {
    const step = items[1].offsetLeft - items[0].offsetLeft;
    const index = Math.round(track.scrollLeft / step);
    track.scrollTo({left: (index + direction) * step, behavior: reduced.matches ? 'instant' : 'smooth'});
  }
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', sync, {passive: true});
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(track);
  controls.hidden = false;
  sync();
})();

(() => {
  const dialog = document.querySelector('.repro-video-dialog');
  if (typeof dialog?.showModal !== 'function') return;
  const player = dialog.querySelector('video');

  document.querySelectorAll('[data-open-repro-video]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const mobile = matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
      const source = mobile ? new URL(player.dataset.mobileSrc, document.baseURI).href : link.href;
      dialog.classList.toggle('is-portrait', mobile);
      if (!dialog.open) dialog.showModal();
      if (player.src !== source) {
        player.poster = mobile ? player.dataset.mobilePoster : player.dataset.poster;
        player.src = source;
      }
      player.play().catch(() => {
        // The native controls remain available if playback requires a second gesture.
      });
    });
  });
  dialog.addEventListener('close', () => player.pause());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();

(() => {
  const button = document.querySelector('.mobile-menu-toggle');
  const nav = document.getElementById('site-navigation');
  const topCta = document.querySelector('.site-header .header-cta');
  if (!button || !nav || !topCta) return;

  const header = button.closest('.site-header');
  const mobile = matchMedia('(max-width: 800px)');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  function setOpen(open) {
    button.setAttribute('aria-expanded', String(open));
    header.toggleAttribute('data-mobile-nav-open', open);
  }

  function syncButton() {
    const visible = mobile.matches && topCta.getBoundingClientRect().bottom <= 0;
    header.toggleAttribute('data-mobile-nav-visible', visible);
    if (!visible) {
      const active = document.activeElement;
      if (active === button || (mobile.matches && nav.contains(active))) {
        topCta.focus({preventScroll: true});
      }
      setOpen(false);
    }
    button.inert = !visible;
  }

  header.setAttribute('data-mobile-nav-ready', '');
  syncButton();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(syncButton).observe(topCta);
  } else {
    addEventListener('scroll', syncButton, {passive: true});
    addEventListener('resize', syncButton, {passive: true});
  }
  button.addEventListener('click', () => setOpen(!isOpen()));
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', event => {
    if (isOpen() && !nav.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !isOpen()) return;
    if (document.querySelector('.repro-video-dialog[open]')) return;
    setOpen(false);
    button.focus();
  });
  mobile.addEventListener('change', syncButton);
})();
