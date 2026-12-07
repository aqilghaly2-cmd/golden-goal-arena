// commentary.js — Indonesian live commentary lines (PES-style), picked at random
// per event and pushed into the HUD feed.
window.SG = window.SG || {};

SG.Commentary = (function () {
  var LINES = {
    kickoff: [
      'Kick-off! Pertandingan dimulai, kedua tim langsung bermain terbuka!',
      'Peluit dibunyikan, babak ini resmi berjalan!',
      'Bola pertama digulirkan — kita saksikan laga seru hari ini!'
    ],
    goal: [
      'GOOOOL! {name} melepaskan tembakan yang tak terbendung!',
      'MASUK! {name} mencatatkan namanya di papan skor!',
      'GOOOL SPEKTAKULER dari {name}! Stadion bergemuruh!',
      '{name} menyambar peluang itu — GOL untuk timnya!'
    ],
    chance: [
      '{name} menusuk ke depan, ini berbahaya!',
      'Serangan balik cepat, {name} membawa bola!',
      '{name} mencari ruang di kotak penalti lawan...'
    ],
    miss: [
      'Tendangannya masih melebar! Sayang sekali!',
      'Meleset tipis di sisi gawang! Penonton menahan napas!',
      'Bola melambung di atas mistar — peluang terbuang!'
    ],
    save: [
      'DITEPIS! Penyelamatan gemilang dari sang kiper!',
      'Kiper membaca arah bola dengan sempurna!',
      'Refleks luar biasa! Bola berhasil diamankan kiper!'
    ],
    foul: [
      'Pelanggaran! {name} menjatuhkan lawannya.',
      'Tekel yang terlalu keras dari {name} — wasit meniup peluit!',
      '{name} terlambat menekel, itu pelanggaran!'
    ],
    yellow: [
      'Kartu kuning untuk {name}! Wasit tidak main-main kali ini.',
      '{name} masuk buku catatan wasit — kartu kuning!'
    ],
    red: [
      'KARTU MERAH! {name} harus meninggalkan lapangan!',
      'DiUSIR! {name} menerima kartu merah — timnya bermain dengan satu pemain lebih sedikit!'
    ],
    offside: [
      'Offside! {name} terjebak perangkap offside!',
      'Bendera terangkat — {name} berada di posisi offside!',
      'Terlalu cepat berlari, {name} dinyatakan offside!'
    ],
    throwin: ['Lemparan ke dalam untuk {team}.', 'Bola keluar lapangan — lemparan ke dalam {team}.'],
    corner: ['Sepak pojok untuk {team}! Kesempatan dari bola mati!', '{team} mendapatkan tendangan sudut!'],
    goalkick: ['Tendangan gawang. Kiper akan memulai lagi permainan.', 'Bola keluar — tendangan gawang untuk {team}.'],
    sub: ['Pergantian pemain: {out} keluar, {in} masuk. Darah segar di lapangan!', '{in} masuk menggantikan {out}.'],
    halftime: ['Turun minum! Babak pertama berakhir.', 'Istirahat babak pertama — kedua tim ke ruang ganti.'],
    fulltime: ['Peluit panjang! Pertandingan berakhir!', 'Selesai! Laga yang luar biasa hari ini!'],
    tackle: ['Tekel bersih! Bola berhasil direbut!', 'Duel keras di lini tengah!'],
    pass: ['Umpan terobosan yang manis!', 'Bola dialirkan dengan sabar dari kaki ke kaki.'],
    post: ['MEMBENTUR TIANG! Sedikit lagi jadi gol!', 'Tiang gawang menyelamatkan sang kiper!']
  };

  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

  function say(type, vars) {
    var arr = LINES[type];
    if (!arr) return;
    var text = pick(arr);
    vars = vars || {};
    for (var k in vars) text = text.split('{' + k + '}').join(vars[k]);
    if (SG.HUD && SG.Match) SG.HUD.addCommentary(SG.Match.clockStr(), text);
  }

  return { say: say };
})();
