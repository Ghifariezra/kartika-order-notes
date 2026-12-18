/** Dipisah agar bisa diganti di test (jsdom tidak mengizinkan location.reload di-mock). */
export function reloadPage() {
  window.location.reload()
}
