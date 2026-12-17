// Corre no Invest101: entrega à página o que foi lido do Investing.
const send = () => chrome.storage.local.get('trade', ({ trade }) => {
  if (trade) window.postMessage({ type: 'i101-trade', payload: JSON.stringify(trade) }, '*');  // '*' porque em file:// a origem é "null"
});
chrome.storage.onChanged.addListener(changes => { if (changes.trade) send(); });
window.addEventListener('message', e => { if (e.source === window && e.data?.type === 'i101-trade-ready') send(); });
send();
