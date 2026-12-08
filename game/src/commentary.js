// commentary.js — English live commentary lines (PES-style), picked at
// random per event and pushed into the HUD feed.
window.SG = window.SG || {};

SG.Commentary = (function () {
  var LINES = {
    kickoff: [
      'Kick-off! We are under way — and both sides are straight onto the front foot!',
      'The whistle blows, and this one is up and running!',
      'Here we go! A mouth-watering clash in store today!',
      'We are under way again — everything still to play for!'
    ],
    goal: [
      'GOOOAL! {name} buries it — unstoppable!',
      'IT\'S IN! {name} writes his name on the scoresheet!',
      'A SPECTACULAR GOAL from {name}! The stadium erupts!',
      '{name} pounces on it — GOAL! What a finish!',
      'CLINICAL! {name} slots it home and wheels away in celebration!'
    ],
    chance: [
      '{name} drives forward — this is dangerous!',
      'A lightning counter-attack, {name} carries it!',
      '{name} is looking for space in the box...',
      '{name} lines it up — can he make it count?'
    ],
    miss: [
      'It flashes wide! So close!',
      'Just past the post! The crowd holds its breath!',
      'Over the bar — a real let-off there!',
      'He drags it wide — what a waste of a chance!'
    ],
    save: [
      'TIPPED AWAY! A magnificent save from the keeper!',
      'The keeper reads it all the way — safely gathered!',
      'What reflexes! Somehow he keeps that out!',
      'STRONG HANDS! The keeper denies him at full stretch!'
    ],
    foul: [
      'A foul! {name} brings his man down.',
      'That is a heavy challenge from {name} — the whistle goes!',
      '{name} is late into the tackle — that is a free kick all day long!'
    ],
    yellow: [
      'A yellow card for {name}! The referee is having none of it.',
      '{name} goes into the book — yellow card!',
      'The referee reaches for his pocket... yellow for {name}.'
    ],
    red: [
      'RED CARD! {name} is off — he has to go!',
      'SENT OFF! {name} sees red — his team are down to six!',
      'It is a straight red for {name}! Absolute drama here!'
    ],
    offside: [
      'Offside! {name} is caught by the offside trap!',
      'The flag is up — {name} had strayed offside!',
      'He went a fraction too early — {name} is offside!'
    ],
    throwin: ['Throw-in for {team}.', 'Out of play — a throw-in to {team}.'],
    corner: ['A corner for {team}! A big chance from the set piece!', '{team} swing in a corner — danger here!'],
    goalkick: ['Goal kick. The keeper will restart play.', 'It is out — a goal kick for {team}.'],
    sub: ['A change: {out} makes way, {in} comes on. Fresh legs!', '{in} replaces {out} — a tactical switch.'],
    halftime: ['Half time! The first half comes to a close.', 'The whistle goes for the break — time to regroup.'],
    fulltime: ['The final whistle! It is all over!', 'Full time! What a match we have witnessed today!'],
    tackle: ['A crunching tackle! The ball is won cleanly!', 'A fierce duel in midfield!'],
    pass: ['A sweet through ball!', 'They work it patiently from foot to foot.'],
    post: ['OFF THE POST! Inches away from a goal!', 'The woodwork saves the keeper!']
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
