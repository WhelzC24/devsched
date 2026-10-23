(() => {
  const token = window.location.hash.slice(1)
  const status = document.getElementById('verification-status')
  if (status) status.textContent = 'Connection verified. You can return to DevSched.'
  if (window.parent !== window && /^[0-9a-f-]{36}$/i.test(token)) {
    window.parent.postMessage({ type: 'devsched-cdn-ready', token }, window.location.origin)
  }
})()
