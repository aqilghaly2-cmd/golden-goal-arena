// hud.js — all DOM presentation: scorebug, banners, commentary feed, bars,
// menus, substitution panel and the full-time stats screen.
window.SG = window.SG || {};

SG.HUD = (function () {
  var el = {};
  var bannerTimer = null;

  function init() {
    ['sb-score', 'sb-clock', 'sb-half', 'banner', 'banner-title', 'banner-sub', 'feed',
     'stam-fill', 'pow-wrap', 'pow-fill', 'menu', 'subs', 'subs-field', 'subs-bench',
     'subs-info', 'fulltime', 'ft-score', 'ft-body', 'ft-verdict',
     'sb-team-you', 'sb-team-cpu', 'ft-you', 'ft-cpu', 'fth-you', 'fth-cpu'].forEach(function (id) {
      el[id] = document.getElementById(id);
    });
  }

  // Club names + colours on the scorebug chips and the full-time screen.
  function setTeams(youClub, cpuClub) {
    function chip(node, clubDef) {
      if (!node) return;
      node.textContent = clubDef.short;
      node.style.background = clubDef.chip;
      node.style.color = clubDef.chipText;
    }
    chip(el['sb-team-you'], youClub);
    chip(el['sb-team-cpu'], cpuClub);
    if (el['ft-you']) el['ft-you'].textContent = youClub.short;
    if (el['ft-cpu']) el['ft-cpu'].textContent = cpuClub.short;
    if (el['fth-you']) el['fth-you'].textContent = youClub.short;
    if (el['fth-cpu']) el['fth-cpu'].textContent = cpuClub.short;
  }

  function updateScorebug(score, clockStr, half) {
    el['sb-score'].textContent = score.YOU + ' - ' + score.CPU;
    el['sb-clock'].textContent = clockStr;
    el['sb-half'].textContent = half === 1 ? '1ST' : '2ND';
  }

  function showBanner(title, sub, cls, ms) {
    var b = el['banner'];
    el['banner-title'].textContent = title;
    el['banner-title'].className = cls || '';
    el['banner-sub'].textContent = sub || '';
    b.classList.add('show');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { b.classList.remove('show'); }, ms || 2400);
  }

  function hideBanner() { el['banner'].classList.remove('show'); }

  function addCommentary(minStr, text) {
    var li = document.createElement('li');
    var b = document.createElement('b');
    b.textContent = minStr + "'";
    li.appendChild(b);
    li.appendChild(document.createTextNode(text));
    var feed = el['feed'];
    feed.insertBefore(li, feed.firstChild);
    while (feed.children.length > 6) feed.removeChild(feed.lastChild);
  }

  function setStamina(v) {
    el['stam-fill'].style.width = Math.round(v * 100) + '%';
    el['stam-fill'].style.background = v < 0.25 ? '#e33' : (v < 0.5 ? '#ffb400' : '#37d67a');
  }

  function setPower(v) {
    if (v === null || v === undefined) { el['pow-wrap'].style.display = 'none'; return; }
    el['pow-wrap'].style.display = 'block';
    el['pow-fill'].style.width = Math.round(v * 100) + '%';
  }

  function show(id) { document.getElementById(id).style.display = 'flex'; }
  function hide(id) { document.getElementById(id).style.display = 'none'; }

  // ---- substitution panel ----
  function playerRow(p, onClick) {
    var li = document.createElement('li');
    var cards = p.yellow ? ' <span class="card-y">■</span>' : '';
    li.innerHTML = '<b>' + p.role + '</b> ' + p.name + cards +
      '<span class="st">STM ' + Math.round(p.stamina) + '</span>';
    li.addEventListener('click', function () { onClick(p, li); });
    return li;
  }

  function showSubs(field, bench, subsLeft, onSwap, onClose) {
    var selOut = null;
    el['subs-info'].textContent = 'Substitutions left: ' + subsLeft + '. Click a player on the pitch, then click a substitute to bring him on.';
    function render() {
      el['subs-field'].innerHTML = '';
      el['subs-bench'].innerHTML = '';
      field.forEach(function (p) {
        if (!p.onField || p.sentOff) return;
        var li = playerRow(p, function (pl, elLi) {
          selOut = pl;
          var kids = el['subs-field'].children;
          for (var i = 0; i < kids.length; i++) kids[i].classList.remove('sel');
          elLi.classList.add('sel');
        });
        el['subs-field'].appendChild(li);
      });
      bench.forEach(function (p) {
        if (p.onField) return;
        var li = playerRow(p, function (pl) {
          if (selOut) { onSwap(selOut, pl); selOut = null; render(); }
        });
        el['subs-bench'].appendChild(li);
      });
    }
    render();
    show('subs');
    document.getElementById('btn-subs-close').onclick = function () { hide('subs'); onClose(); };
  }

  function hideSubs() { hide('subs'); }

  function showFulltime(score, verdict, rows) {
    el['ft-score'].textContent = score.YOU + ' - ' + score.CPU;
    el['ft-verdict'].textContent = verdict;
    var html = '';
    rows.forEach(function (r) { html += '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; });
    el['ft-body'].innerHTML = html;
    show('fulltime');
  }

  return {
    init: init, setTeams: setTeams, updateScorebug: updateScorebug, showBanner: showBanner, hideBanner: hideBanner,
    addCommentary: addCommentary, setStamina: setStamina, setPower: setPower,
    showSubs: showSubs, hideSubs: hideSubs, showFulltime: showFulltime,
    showOverlay: show, hideOverlay: hide
  };
})();
