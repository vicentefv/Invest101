// Corre no calendário do Investing. Os campos fixos vêm do __NEXT_DATA__; o real, o previsto, a cor e as estrelas
// vêm das linhas visíveis, que o Investing atualiza sozinho quando a notícia sai.
(() => {
  if (!/^\/economic-calendar\/?$/.test(location.pathname)) return;  // as páginas de cada notícia têm outros dados
  const blob = document.getElementById('__NEXT_DATA__');
  if (!blob) return;
  const store = JSON.parse(blob.textContent).props.pageProps.state.economicCalendarStore;
  const base = Object.values(store.calendarEventsByDate).flat().filter(e => e.type !== 'holiday' && e.time);
  if (!base.length) return;
  const seen = new Map();  // se o utilizador mudar de dia na página, as linhas desaparecem: fica o último valor visto
  let last = '', lastAt = 0, lastRun = 0, timer = 0;
  const day = new Date().toDateString();  // separador de ontem: relê, para não passar notícias velhas por novas

  function read() {
    timer = 0; lastRun = Date.now();
    if (new Date().toDateString() !== day) return location.reload();
    const rows = new Map([...document.querySelectorAll('tr[id]')].map(r => [r.id.split('-')[1], r]));
    const events = base.map(e => {
      const id = String(e.occurrenceId), td = rows.get(id)?.cells;
      let live = seen.get(id);
      if (td && td.length >= 8) {
        const text = i => td[i].innerText.trim();
        live = { actual: text(5), forecast: text(6), previous: text(7),
          color: /positive/.test(td[5].className) ? 'green' : /negative/.test(td[5].className) ? 'red' : '',
          stars: td[4].querySelectorAll('.icon-star-filled.opacity-60').length };
        seen.set(id, live);
      }
      return { id, t: e.time, cur: e.currency,
        imp: live?.stars || +e.importance,
        name: [e.event, e.suffix, e.period].filter(Boolean).join(' '),
        actual: live ? live.actual : e.actual || '', forecast: live ? live.forecast : e.forecast || '',
        previous: live ? live.previous : e.previous || '', color: live ? live.color : e.actualColor || '',
        speech: String(e.isSpeech) === 'true' };
    });
    const json = JSON.stringify(events), now = Date.now();
    if (json === last && now - lastAt < 60000) return;
    last = json; lastAt = now;
    chrome.storage.local.set({ trade: { readAt: now, events } });
  }

  // o MutationObserver não é travado em separadores escondidos, os temporizadores sim
  new MutationObserver(() => {
    if (Date.now() - lastRun > 500) read(); else if (!timer) timer = setTimeout(read, 500);
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
  read();
})();
