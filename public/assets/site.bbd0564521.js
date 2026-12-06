// Calz88 network — progressive enhancement. Every page works without this file.
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  /* ── Mobile navigation ── */
  document.querySelectorAll('.nav-toggle').forEach(function (btn) {
    var nav = document.getElementById(btn.getAttribute('aria-controls'));
    if (!nav) return;
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('is-open', !open);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        btn.setAttribute('aria-expanded', 'false');
        nav.classList.remove('is-open');
        btn.focus();
      }
    });
  });

  /* ── Responsive preview (Calz88 Digital) ── */
  document.querySelectorAll('[data-frame-demo]').forEach(function (demo) {
    var tabs = demo.querySelector('.frame-tabs');
    var frame = demo.querySelector('.frame');
    if (!tabs || !frame) return;
    tabs.hidden = false;
    tabs.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-size]');
      if (!btn) return;
      frame.setAttribute('data-size', btn.getAttribute('data-size'));
      tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
    });
  });

  /* ── Portfolio / gallery filters ── */
  document.querySelectorAll('[data-filter-bar]').forEach(function (bar) {
    var target = document.getElementById(bar.getAttribute('data-filter-bar'));
    if (!target) return;
    var status = bar.parentNode.querySelector('[data-filter-status]');
    bar.hidden = false;
    bar.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      var value = btn.getAttribute('data-filter');
      bar.querySelectorAll('button[data-filter]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      var shown = 0;
      target.querySelectorAll('[data-filter-item]').forEach(function (item) {
        var cats = (item.getAttribute('data-filter-item') || '').split(' ');
        var match = value === 'all' || cats.indexOf(value) !== -1;
        item.hidden = !match;
        if (match) shown++;
      });
      if (status) status.textContent = 'Showing ' + shown + (shown === 1 ? ' item' : ' items');
    });
  });

  /* ── Lightbox for galleries ── */
  var galleries = document.querySelectorAll('[data-lightbox-gallery]');
  if (galleries.length && typeof HTMLDialogElement === 'function') {
    var dlg = document.createElement('dialog');
    dlg.className = 'lightbox';
    dlg.setAttribute('aria-label', 'Image viewer');
    dlg.innerHTML =
      '<div class="lightbox-inner"><div class="lightbox-media"></div>' +
      '<div class="lightbox-bar"><p class="lightbox-caption"></p>' +
      '<div><button type="button" data-lb="prev">Previous</button> ' +
      '<button type="button" data-lb="next">Next</button> ' +
      '<button type="button" data-lb="close">Close</button></div></div></div>';
    document.body.appendChild(dlg);
    var media = dlg.querySelector('.lightbox-media');
    var caption = dlg.querySelector('.lightbox-caption');
    var items = [];
    var index = 0;
    var opener = null;

    function visibleItems(gallery) {
      return Array.prototype.filter.call(gallery.querySelectorAll('[data-lightbox]'), function (a) {
        return !a.closest('[hidden]');
      });
    }
    function render() {
      var a = items[index];
      var type = a.getAttribute('data-type');
      var src = a.getAttribute('href');
      var alt = a.getAttribute('data-alt') || '';
      media.innerHTML = '';
      if (type === 'video') {
        var v = document.createElement('video');
        v.src = src; v.controls = true; v.playsInline = true; v.preload = 'metadata';
        if (a.getAttribute('data-poster')) v.poster = a.getAttribute('data-poster');
        v.setAttribute('aria-label', alt);
        media.appendChild(v);
      } else if (type === 'embed') {
        var wrap = document.createElement('div');
        wrap.className = 'embed';
        var f = document.createElement('iframe');
        f.src = a.getAttribute('data-embed');
        f.title = alt || 'Video';
        f.allow = 'autoplay; fullscreen; picture-in-picture';
        f.allowFullscreen = true;
        wrap.appendChild(f);
        media.appendChild(wrap);
      } else {
        var img = document.createElement('img');
        img.src = src; img.alt = alt;
        media.appendChild(img);
      }
      caption.textContent = (a.getAttribute('data-caption') || '') + '  (' + (index + 1) + ' of ' + items.length + ')';
      dlg.querySelector('[data-lb="prev"]').disabled = items.length < 2;
      dlg.querySelector('[data-lb="next"]').disabled = items.length < 2;
    }
    function step(d) { index = (index + d + items.length) % items.length; render(); }

    galleries.forEach(function (gallery) {
      gallery.addEventListener('click', function (e) {
        var a = e.target.closest('[data-lightbox]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        items = visibleItems(gallery);
        index = Math.max(0, items.indexOf(a));
        opener = a;
        render();
        dlg.showModal();
      });
    });
    dlg.addEventListener('click', function (e) {
      var act = e.target.getAttribute && e.target.getAttribute('data-lb');
      if (act === 'close' || e.target === dlg) dlg.close();
      if (act === 'prev') step(-1);
      if (act === 'next') step(1);
    });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    dlg.addEventListener('close', function () {
      media.innerHTML = '';
      if (opener) opener.focus();
    });
  }

  /* ── Click-to-load video embeds (no third-party request until asked) ── */
  document.querySelectorAll('[data-embed-load]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = btn.getAttribute('data-embed-load');
      f.title = btn.getAttribute('data-title') || 'Video';
      f.allow = 'autoplay; fullscreen; picture-in-picture';
      f.allowFullscreen = true;
      f.className = 'embed-frame';
      btn.replaceWith(f);
    });
  });

})();
