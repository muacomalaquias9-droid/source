(function () {
  const port = (new URLSearchParams(location.search).get('porta') || '3000').replace(/\D/g, '') || '3000';
  const online = (document.querySelector('meta[name="olho-url"]') || {}).content || '';
  const target = online || 'http://localhost:' + port + '/';
  const link = document.getElementById('abrir');
  const state = document.getElementById('estado');
  link.href = target;
  if (location.protocol === 'http:' || location.protocol === 'https:') { if (location.pathname.endsWith('index.html')) location.replace('/'); return; }
  fetch(target, { mode: 'no-cors' }).then(() => { state.textContent = 'Servidor detetado. A abrir...'; location.href = target; }).catch(() => { state.textContent = 'Servidor ainda nao esta ligado.'; });
})();
