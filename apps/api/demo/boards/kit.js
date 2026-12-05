// The board kit's behaviour (demo/boards/README.md): worked steps one tap at a time, and the
// check-yourself question. No network, no storage; the page works the same every time it opens.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // <ol class="steps" data-steps>: the first step shows, a button under it reveals the rest. Elements
  // with data-after="<list id>" appear once the last step is out.
  Array.prototype.forEach.call(document.querySelectorAll('ol[data-steps]'), function (list) {
    var items = Array.prototype.slice.call(list.children);
    if (items.length < 2) return;
    var after = list.id ? Array.prototype.slice.call(document.querySelectorAll('[data-after="' + list.id + '"]')) : [];
    var shown = 1;
    items.forEach(function (li, i) { if (i > 0) li.hidden = true; });
    after.forEach(function (el) { el.hidden = true; });
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'next';
    var live = document.createElement('p');
    live.setAttribute('aria-live', 'polite');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)';
    function label() {
      button.innerHTML = 'Next step <span>' + (shown + 1) + ' of ' + items.length + '</span>';
    }
    label();
    list.parentNode.insertBefore(button, list.nextSibling);
    list.parentNode.insertBefore(live, button.nextSibling);
    button.addEventListener('click', function () {
      var li = items[shown++];
      li.hidden = false;
      if (!reduce) li.classList.add('in');
      live.textContent = 'Step ' + shown + ': ' + (li.querySelector('.say') || li).textContent;
      if (shown >= items.length) {
        button.remove();
        after.forEach(function (el) { el.hidden = false; });
      } else {
        label();
      }
    });
  });

  // <div class="check">: options are .opt buttons, the right one has data-right; .why explains.
  Array.prototype.forEach.call(document.querySelectorAll('.check'), function (box) {
    var options = box.querySelectorAll('.opt');
    var why = box.querySelector('.why');
    if (why) {
      why.hidden = true;
      why.setAttribute('aria-live', 'polite');
    }
    Array.prototype.forEach.call(options, function (option) {
      option.addEventListener('click', function () {
        var right = option.hasAttribute('data-right');
        Array.prototype.forEach.call(options, function (other) {
          other.disabled = true;
          if (other.hasAttribute('data-right')) other.classList.add('right');
          else if (other !== option) other.classList.add('off');
        });
        if (!right) option.classList.add('wrong');
        if (why) {
          var verdict = why.querySelector('.verdict');
          if (verdict) {
            verdict.textContent = right ? 'Right.' : 'Not quite.';
            verdict.className = 'verdict ' + (right ? 'right' : 'wrong');
          }
          why.hidden = false;
        }
      });
    });
  });
})();
