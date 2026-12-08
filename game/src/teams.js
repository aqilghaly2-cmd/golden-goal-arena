// teams.js — the club book: ten world-famous clubs with their real kit
// colours/patterns (drawn procedurally — generic initial badges only, no
// official crests), the shirt-texture factory, and the team-select state.
window.SG = window.SG || {};

SG.Teams = (function () {
  // pattern: 'solid' | 'stripes' | 'psg' (navy + central white band)
  var CLUBS = [
    { name: 'Real Madrid',       short: 'RMA', pattern: 'solid',   colA: '#f4f4f6', colB: '#f4f4f6', shorts: 0xf4f4f6, socks: 0xf4f4f6, sleeve: '#e9ebef', chip: '#e9ebef', chipText: '#101828', trim: '#c8a44d' },
    { name: 'FC Barcelona',      short: 'BAR', pattern: 'stripes', colA: '#004d98', colB: '#a50044', shorts: 0x004d98, socks: 0x004d98, sleeve: '#004d98', chip: '#004d98', chipText: '#ffffff', trim: '#a50044' },
    { name: 'Manchester United', short: 'MUN', pattern: 'solid',   colA: '#da291c', colB: '#da291c', shorts: 0xf4f4f6, socks: 0x16181d, sleeve: '#da291c', chip: '#da291c', chipText: '#ffffff', trim: '#f4f4f6' },
    { name: 'Liverpool',         short: 'LIV', pattern: 'solid',   colA: '#c8102e', colB: '#c8102e', shorts: 0xc8102e, socks: 0xc8102e, sleeve: '#c8102e', chip: '#c8102e', chipText: '#ffffff', trim: '#f4f4f6' },
    { name: 'Manchester City',   short: 'MCI', pattern: 'solid',   colA: '#6cabdd', colB: '#6cabdd', shorts: 0xf4f4f6, socks: 0x6cabdd, sleeve: '#6cabdd', chip: '#6cabdd', chipText: '#101828', trim: '#ffffff' },
    { name: 'Bayern Munich',     short: 'BAY', pattern: 'solid',   colA: '#dc052d', colB: '#dc052d', shorts: 0xdc052d, socks: 0xdc052d, sleeve: '#dc052d', chip: '#dc052d', chipText: '#ffffff', trim: '#ffffff' },
    { name: 'Paris Saint-Germain', short: 'PSG', pattern: 'psg',   colA: '#004170', colB: '#004170', shorts: 0x004170, socks: 0x004170, sleeve: '#004170', chip: '#004170', chipText: '#ffffff', trim: '#da291c' },
    { name: 'Juventus',          short: 'JUV', pattern: 'stripes', colA: '#151515', colB: '#f4f4f6', shorts: 0x151515, socks: 0x151515, sleeve: '#f4f4f6', chip: '#151515', chipText: '#ffffff', trim: '#f4f4f6' },
    { name: 'Chelsea',           short: 'CHE', pattern: 'solid',   colA: '#034694', colB: '#034694', shorts: 0x034694, socks: 0xf4f4f6, sleeve: '#034694', chip: '#034694', chipText: '#ffffff', trim: '#ffffff' },
    { name: 'AC Milan',          short: 'MIL', pattern: 'stripes', colA: '#c8102e', colB: '#151515', shorts: 0xf4f4f6, socks: 0x151515, sleeve: '#151515', chip: '#151515', chipText: '#ffffff', trim: '#c8102e' }
  ];

  var picks = { YOU: 0, CPU: 1 }; // El Clasico by default: Real Madrid v Barcelona
  var texCache = {};

  function club(idx) { return CLUBS[idx]; }
  function clubFor(team) { return CLUBS[picks[team]]; }
  function pickOf(team) { return picks[team]; }

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // Shirt texture: kit pattern + baked vertical gradient shading
  // (lit chest -> shaded hem) and a trim band at the bottom.
  function shirtTexture(clubDef) {
    if (texCache[clubDef.short]) return texCache[clubDef.short];
    var c = document.createElement('canvas'); c.width = 128; c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = clubDef.colA; g.fillRect(0, 0, 128, 128);
    if (clubDef.pattern === 'stripes') {
      g.fillStyle = clubDef.colB;
      for (var x = 16; x < 128; x += 32) g.fillRect(x, 0, 16, 128);
    } else if (clubDef.pattern === 'psg') {
      g.fillStyle = '#f4f4f6'; g.fillRect(52, 0, 24, 128);       // central white band
      g.fillStyle = '#da291c'; g.fillRect(49, 0, 3, 128); g.fillRect(76, 0, 3, 128);
    }
    // gradient shading over the pattern
    var grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.20)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.26)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    // fabric speckle
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (var i = 0; i < 260; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
    // hem trim
    g.fillStyle = clubDef.trim; g.fillRect(0, 118, 128, 10);
    var tex = new THREE.CanvasTexture(c);
    texCache[clubDef.short] = tex;
    return tex;
  }

  // Generic badge: a shield in club colours with the club's initials.
  // Deliberately NOT any official crest — just letters on a shield.
  function badgeURL(clubDef) {
    var c = document.createElement('canvas'); c.width = 96; c.height = 96;
    var g = c.getContext('2d');
    function shieldPath() {
      g.beginPath();
      g.moveTo(48, 90);
      g.bezierCurveTo(20, 76, 10, 58, 10, 30);
      g.lineTo(10, 10); g.lineTo(86, 10); g.lineTo(86, 30);
      g.bezierCurveTo(86, 58, 76, 76, 48, 90);
      g.closePath();
    }
    shieldPath();
    g.save(); g.clip();
    g.fillStyle = clubDef.colA; g.fillRect(0, 0, 96, 96);
    if (clubDef.pattern === 'stripes') {
      g.fillStyle = clubDef.colB;
      for (var x = 12; x < 96; x += 24) g.fillRect(x, 0, 12, 96);
    } else if (clubDef.pattern === 'psg') {
      g.fillStyle = '#f4f4f6'; g.fillRect(40, 0, 16, 96);
      g.fillStyle = '#da291c'; g.fillRect(37, 0, 3, 96); g.fillRect(56, 0, 3, 96);
    }
    var grad = g.createLinearGradient(0, 0, 0, 96);
    grad.addColorStop(0, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = grad; g.fillRect(0, 0, 96, 96);
    g.restore();
    shieldPath();
    g.lineWidth = 4; g.strokeStyle = '#f4f4f6'; g.stroke();
    g.font = '900 30px Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.55)';
    g.strokeText(clubDef.short, 48, 44);
    g.fillStyle = '#ffffff';
    g.fillText(clubDef.short, 48, 44);
    return c.toDataURL();
  }

  function rerollCPU() {
    var n;
    do { n = (Math.random() * CLUBS.length) | 0; } while (n === picks.YOU);
    picks.CPU = n;
    return n;
  }

  // Builds the club grid + CPU readout inside the menu panel.
  function mountSelect(gridEl, cpuBadgeEl, cpuNameEl, onChange) {
    function refresh() {
      var kids = gridEl.children;
      for (var i = 0; i < kids.length; i++) {
        kids[i].className = 'club-btn' + (i === picks.YOU ? ' sel' : '');
      }
      cpuBadgeEl.src = badgeURL(CLUBS[picks.CPU]);
      cpuNameEl.textContent = CLUBS[picks.CPU].name;
    }
    CLUBS.forEach(function (clubDef, i) {
      var b = document.createElement('button');
      b.className = 'club-btn';
      b.type = 'button';
      var img = document.createElement('img');
      img.src = badgeURL(clubDef); img.alt = clubDef.short;
      var label = document.createElement('span');
      label.textContent = clubDef.name;
      b.appendChild(img); b.appendChild(label);
      b.addEventListener('click', function () {
        picks.YOU = i;
        if (picks.CPU === i) rerollCPU();
        refresh();
        if (SG.Audio) SG.Audio.uiClick();
        if (onChange) onChange();
      });
      gridEl.appendChild(b);
    });
    refresh();
    return { refresh: refresh };
  }

  return {
    CLUBS: CLUBS, club: club, clubFor: clubFor, pickOf: pickOf,
    shirtTexture: shirtTexture, badgeURL: badgeURL,
    rerollCPU: rerollCPU, mountSelect: mountSelect
  };
})();
