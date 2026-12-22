// Uma instância por sessão desbloqueada. Ao sair, até callbacks antigos ficam inertes.
export function startInactivityTimer(onLock: () => void) {
  let active = true;
  let timer: ReturnType<typeof setTimeout>;
  function stop() {
    active = false;
    clearTimeout(timer);
  }
  function lock() {
    if (!active) return;
    stop();
    onLock();
  }
  function renew() {
    if (!active) return;
    clearTimeout(timer);
    timer = setTimeout(lock, 5 * 60 * 1000);
  }
  renew();
  return { renew, lock, stop };
}
