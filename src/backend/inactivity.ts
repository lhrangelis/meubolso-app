const inactivityMs = 5 * 60 * 1000;

function trace(event: string) {
  if (typeof __DEV__ !== 'undefined' && __DEV__)
    console.debug('[inatividade]', event, new Date().toISOString());
}

// Uma instância por sessão desbloqueada. Ao sair, até callbacks antigos ficam inertes.
export function startInactivityTimer(onLock: () => void) {
  let active = true;
  let deadline = Date.now() + inactivityMs;
  let timer = setTimeout(expire, inactivityMs);
  // Reconfere o prazo mesmo se o disparo principal atrasar.
  const fallback = setInterval(check, 15000);
  trace('início');
  function stop() {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    clearInterval(fallback);
    trace('fim');
  }
  function lock() {
    if (!active) return;
    stop();
    onLock();
  }
  function expire() {
    if (!active) return;
    trace('prazo esgotado');
    lock();
  }
  function check() {
    if (active && Date.now() >= deadline) expire();
  }
  function renew() {
    check();
    if (!active) return;
    deadline = Date.now() + inactivityMs;
    clearTimeout(timer);
    timer = setTimeout(expire, inactivityMs);
    trace('renovação');
  }
  return { renew, lock, stop, check };
}
