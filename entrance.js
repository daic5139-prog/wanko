// The invitation lives in the browser fragment. Never attach it to requests,
// analytics, clipboard helpers, persistent storage or the public repository.
(async () => {
  const label = document.querySelector('#notice');
  const dots = document.querySelector('#entry .dots');
  const retry = document.querySelector('#entry button');
  retry.onclick = () => location.reload();
  function stop(text, canRetry = false) {
    dots.hidden = true;
    label.textContent = text;
    retry.hidden = !canRetry;
  }
  const missing = '配布されたリンクかQRコードから\nお庭を開いてください。';
  const code = location.hash.slice(1);
  window.addEventListener('hashchange', () => location.reload());
  if (window.top !== window.self || !/^[\w-]{43}$/.test(code)) return stop(missing);
  if (!globalThis.crypto?.subtle)
    return stop('SafariまたはChromeの最新版で\nリンクを開き直してください。');
  const root = new URL('./', location.href);
  const boot = new URL(document.currentScript?.src || document.querySelector('script[defer]').src);
  const release = boot.search;
  const text = new TextDecoder();
  const bytes = new TextEncoder();
  const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/') + '=');
  if (btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') !== code)
    return stop(missing);
  const key = await crypto.subtle.importKey(
    'raw',
    Uint8Array.from(raw, (c) => c.charCodeAt(0)),
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  async function read(name, signal = AbortSignal.timeout(30000)) {
    const url = new URL(name + release, root);
    const r = await fetch(url, {
      signal,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
    });
    if (!r.ok) throw Error('offline');
    const data = new Uint8Array(await r.arrayBuffer());
    return crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: bytes.encode(name) },
      key,
      data.subarray(12)
    );
  }
  let game;
  try {
    game = JSON.parse(text.decode(await read('game.dat')));
  } catch (err) {
    return err.name === 'OperationError'
      ? stop('リンクが途中で切れているか、使えなくなっています。\n最新のリンクを開いてください。')
      : stop('お庭に接続できませんでした。\n通信環境を確認してください。', true);
  }
  try {
    const base = document.createElement('base');
    base.href = game.assets;
    document.head.prepend(base);
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = game.style;
    const styled = new Promise((ok, bad) => {
      css.onload = ok;
      css.onerror = bad;
      setTimeout(() => bad(Error('theme')), 30000);
    });
    document.head.append(css);
    const favicon = document.querySelector('link[rel=icon]');
    favicon.href = 'assets/app-192.png';
    const apple = document.createElement('link');
    apple.rel = 'apple-touch-icon';
    apple.href = favicon.href;
    document.head.append(apple);
    const files = {
      'assets/places.txt': ['spots.dat', 'text/plain;charset=utf-8'],
      'assets/garden.mp3': ['music.dat', 'audio/mpeg'],
      'assets/opening.mp4': ['film.dat', 'video/mp4'],
    };
    globalThis.wankoAsset = async (path, opts = {}) => {
      const [file, type] = files[path];
      return new Response(await read(file, opts.signal), { headers: { 'Content-Type': type } });
    };
    await styled;
    const script = document.createElement('script');
    const start = URL.createObjectURL(new Blob([game.script], { type: 'text/javascript' }));
    script.src = start;
    script.onload = () => URL.revokeObjectURL(start);
    script.onerror = () => {
      URL.revokeObjectURL(start);
      document.body.replaceChildren(
        document.createTextNode('お庭を開けませんでした。もう一度リンクを開いてください。')
      );
    };
    document.getElementById('splash').remove();
    document.body.innerHTML = game.body;
    document.body.append(script);
  } catch {
    stop('画像を読み込めませんでした。\n通信環境を確認してください。', true);
  }
})().catch(() => {
  document.querySelector('#entry .dots')?.setAttribute('hidden', '');
  const text = document.getElementById('notice');
  if (text) text.textContent = 'SafariまたはChromeでリンクを開き直してください。';
});
