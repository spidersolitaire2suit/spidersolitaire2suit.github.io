/* Share button: opens the share menu of the phone, or copies the link on a computer. */
(function () {
  var b = document.getElementById('copyLink'); if (!b) return;
  b.addEventListener('click', function () {
    var d = { title: b.dataset.title, url: b.dataset.url }, old = b.textContent;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share(d).catch(function () {}); return; }
    navigator.clipboard.writeText(d.url).then(function () { b.textContent = 'Link copied'; }, function () { b.textContent = d.url; }).then(function () { setTimeout(function () { b.textContent = old; }, 2500); });
  });
})();
