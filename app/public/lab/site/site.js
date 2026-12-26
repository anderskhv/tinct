/* The topic pages' shared behaviour (src/seo/sitePage.ts): on a phone the open book shows one edition at a time and
   its switch changes which (a wider screen shows both), and a signed-in reader is not asked to sign in. Nothing here
   calls the server or keeps anything on the device. */
(function () {
  'use strict'
  if (/(?:^|;\s*)tinct_auth=1(?:;|$)/.test(document.cookie)) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-site-signin]'), function (link) { link.remove() })
    // The library link is then the only one, so a phone shows it too.
    Array.prototype.forEach.call(document.querySelectorAll('.site-top .site-wide'), function (link) { link.classList.remove('site-wide') })
  }
  var book = document.querySelector('[data-open-book]')
  if (!book) return
  var buttons = Array.prototype.slice.call(book.querySelectorAll('[data-open-view]'))
  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      book.setAttribute('data-view', button.getAttribute('data-open-view'))
      buttons.forEach(function (other) { other.setAttribute('aria-pressed', String(other === button)) })
    })
  })
})()
