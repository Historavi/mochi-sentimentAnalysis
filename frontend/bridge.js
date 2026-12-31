// Meneruskan permintaan prediksi ke Python lewat Streamlit (pengganti server Flask).
(() => {
  const realFetch = window.fetch.bind(window);
  const send = (type, data) => window.parent.postMessage({ isStreamlitMessage: true, type, ...data }, '*');
  let pending = null, queue = Promise.resolve();

  window.addEventListener('message', e => {
    if (e.data?.type !== 'streamlit:render') return;
    const res = e.data.args.response;
    if (pending && res && res.id === pending.id) {
      pending.resolve(new Response(JSON.stringify(res.data), { status: res.status }));
      pending = null;
    }
  });

  const toBase64 = file => new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result.split(',')[1]);
    r.onerror = fail;
    r.readAsDataURL(file);
  });

  window.fetch = (url, options = {}) => {
    if (!['/predict', '/predict-batch', '/read-excel'].includes(url)) return realFetch(url, options);
    const run = async () => {
      let body;
      if (url === '/read-excel') {
        const file = options.body.get('file');
        body = { name: file.name, content: await toBase64(file) };
      } else body = JSON.parse(options.body);
      const id = Date.now() + '-' + Math.random().toString(36).slice(2);
      return new Promise(resolve => {
        pending = { id, resolve };
        send('streamlit:setComponentValue', { value: { id, url, body }, dataType: 'json' });
      });
    };
    const result = queue.then(run);
    queue = result.catch(() => {});
    return result;
  };

  send('streamlit:componentReady', { apiVersion: 1 });
  send('streamlit:setFrameHeight', { height: 800 });
})();
