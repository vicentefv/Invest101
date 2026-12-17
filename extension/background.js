// Um clique no ícone abre (ou relê) o Investing e mostra o separador Trading.
// Se uma notícia já saiu e o valor real não apareceu, relê o separador do Investing.
const INVESTING = 'https://www.investing.com/economic-calendar/';
const SITE = 'https://vicentefv.github.io/Invest101/';
const LOCAL = 'file:///*/Invest101/dist/*';  // cópia local, enquanto o separador não está publicado
const calendarTab = async () => (await chrome.tabs.query({ url: 'https://www.investing.com/economic-calendar*' }))
  .find(t => /^\/economic-calendar\/?$/.test(new URL(t.url).pathname));

chrome.action.onClicked.addListener(async () => {
  const inv = await calendarTab();
  if (inv) await chrome.tabs.reload(inv.id); else await chrome.tabs.create({ url: INVESTING, active: false });
  const [site] = await chrome.tabs.query({ url: [LOCAL, SITE + '*'] });
  if (site) {
    await chrome.tabs.update(site.id, { active: true, url: site.url.split('#')[0] + '#trading' });
    await chrome.windows.update(site.windowId, { focused: true });
  } else await chrome.tabs.create({ url: SITE + '#trading' });
});

const waiting = e => e.imp >= 2 && !e.speech && e.forecast && !e.actual;

async function schedule() {
  const { trade } = await chrome.storage.local.get('trade');
  if (!trade) return;
  const now = Date.now();
  // próxima verificação: 45 s depois de cada saída; enquanto faltar o valor, de minuto a minuto até 10 min
  const times = trade.events.filter(waiting).map(e => Date.parse(e.t))
    .filter(t => t > now - 10 * 60000).map(t => Math.max(t + 45000, now + 60000));
  if (!times.length) return;
  // a extensão grava de minuto a minuto: só se antecipa o alarme, senão ficava sempre adiado
  const when = Math.min(...times), alarm = await chrome.alarms.get('out');
  if (!alarm || alarm.scheduledTime > when) chrome.alarms.create('out', { when });
}

chrome.storage.onChanged.addListener(changes => { if (changes.trade) schedule(); });
chrome.alarms.onAlarm.addListener(async () => {
  const { trade } = await chrome.storage.local.get('trade');
  const now = Date.now();
  const late = trade?.events.filter(waiting).some(e => { const t = Date.parse(e.t); return t < now - 40000 && t > now - 10 * 60000; });
  const inv = late && await calendarTab();
  if (inv) await chrome.tabs.reload(inv.id);
  schedule();
});
