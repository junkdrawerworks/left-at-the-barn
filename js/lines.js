// What the driver says. They have not looked at the map and they aren't going to.
export const LINES = {
  up: ['Oh good, you’re up. Where are we?', 'There you are. I’ve been hoping you’d wake up. Where are we?', 'You were snoring. Any idea where this is?'],
  junction: ['Junction. Which way?', 'Here’s a junction. What’ll it be?', 'Coming up on something. Which way?', 'You’re the one with the map. Which way?', 'Decision time.', 'Road splits up here. Your call.', 'Well? Which way?'],
  wait: ['I’m stopped. Which way?', 'Take your time. I mean, don’t.', 'We’re just sitting here, you know.', 'I’m at the line. Any minute now.', 'It’s a map, not a novel.'],
  honk: ['He’s honking at us.', 'There’s someone behind us. He’s not happy.', 'Now we’re holding people up.'],
  longer: ['There’s No hurry in the menu, if you’d like longer.'], // once, after the first of those there ever is
  picked: { left: 'Fine. I’m going left.', straight: 'Fine. Straight on, then.', right: 'Fine. I’m going right.' },
  noway: { left: ['There’s no left here. What else have you got?', 'Left? Into the field?'], straight: ['There’s no straight on. Left or right?', 'Can’t go straight. The road doesn’t.'], right: ['There’s no right here. What else have you got?', 'Right? That’s a ditch.'] },
  closed: ['That way’s shut. Is that on your map?', 'Road closed. Got another idea?', 'Barrier across it. Pick another.'],
  // Called too late to stop for: what's wrong with it, and what the driver's doing about it.
  tooLate: { left: 'No left here.', straight: 'No straight on here.', right: 'No right here.', closed: 'That way’s shut.' },
  going: { left: 'Too late, I’m going left.', straight: 'Too late, I’m going straight on.', right: 'Too late, I’m going right.' },
  confirm: { left: ['Left here. Got it.', 'Left it is.', 'Here’s your left.', 'Left. You sound sure.', 'Going left. No take-backs.'], straight: ['Straight on. Got it.', 'Straight through, then.', 'Keeping on.', 'Straight on. My favorite.', 'Nothing to it. Straight on.'], right: ['Right here. Got it.', 'Right it is.', 'Here’s your right.', 'Going right. Write that down.', 'Right. You’re the one with the map.'] },
  gravel: ['Gravel. Is this really the way?', 'Oh good. Gravel.', 'Hear that? That’s the paint.', 'This had better be a shortcut.'],
  smooth: ['Ah. Pavement.', 'That’s better.', 'My teeth thank you.'],
  railSoft: ['Nice and easy over the tracks.', 'Barely felt it.', 'Good call, slowing down.'],
  railHard: ['Tracks! You could’ve said.', 'Was that on the map?', 'That’s going to wake somebody.', 'Warn me next time. I can’t read and drive.'],
  covered: ['Covered bridge. Hold your breath and make a wish.', 'Look at that. A covered bridge.'],
  bridge: ['River.', 'There’s the river.', 'Over the river.', 'Water. That ought to narrow it down.'],
  uturn: ['Not a word. We’re turning round.', 'Round we go. I’m not mad.', 'I knew it. I didn’t say anything, but I knew it.', 'Hang on to something.'],
  late: ['We’re late now. Just so you know.', 'Well, that’s the time gone.'],
  over: ['Take a minute. Not two.', 'I’ll stop. They might not like it back there.'],
  two: ['That’s two.', 'Any luck?', 'They’re going to notice we’ve stopped.'], // still there two minutes later, by the dash
  step: ['Thought you’d never ask.', 'This is as on it as it gets.', 'Stepping. Quietly.'], // the first time they're told to
  overRelaxed: ['Take as long as you like. I’ve got the crossword.', 'No hurry. Have a good look.', 'I’ll be here. So will the road.'], // with No hurry on, when the clock's stopped as well
  ask: ['We don’t need to ask. That’s six minutes. Press again if you mean it.', 'I’m not asking, you ask. That’s six minutes. Press again if you mean it.'],
  pair: ['You say what you can see. They say which way.', 'Read it all out to them. Barns, churches, bridges.'], // somebody else has the map
  asked: ['They put an X on your map. I heard laughing.', '“You’re right here,” they said. Then they drew an X.', 'They knew exactly where we are. It’s marked.'],
  cantturn: ['Not here. Give me some road.'],
  // What woke them, said first, and then who's awake.
  woke: { tracks: ['That was the tracks.', 'Those tracks did it.'], gravel: ['That was the gravel.', 'That’s gravel for you.'], honk: ['That was somebody honking at us.', 'Somebody had to honk.'], turn: ['That was the U-turn.', 'That’s turning round for you.'], ask: ['That was all the talking.', 'We should’ve whispered.'], still: ['We sat here too long.', 'That’s what stopping does.'] },
  // On a long quiet stretch, to nobody in particular. None of it's any help: they haven't looked at the map, and it's not about anything that's on it.
  chat: ['You’re quiet.', 'I like this bit.', 'I can hear you thinking.', 'If I start humming, stop me.', 'I’d put the radio on, but.', 'There’s a mint in here somewhere. Don’t rustle it.', 'I had a good thought a minute ago. It’s gone.', 'Is that my stomach or yours?', 'Don’t mind me. I’m just driving.', 'Nobody’s said a word in ages. It’s nice.', 'Are you warm enough? I can’t find the knob.'],
  cows: ['Cows.'],
  perfect: ['Not a wrong turn, not a peep.', 'Who needs a blue dot?', 'That’s how it’s done.', 'You could do this for a living.', 'They slept through it all.'], // the top of the card, when it's all three
  same: ['We’ve been here before.', 'Haven’t we seen this already?', 'This looks familiar.'],
};
// By who's in the back.
export const BACK = {
  baby: { who: 'the baby', off: ['Everybody in? Shh. Off we go.', 'Forty minutes that took. Nobody sneeze.', 'The baby’s down. Close the door like it’s made of glass.', 'Seat’s buckled, eyes are shut. Off we go.'], stir: ['The baby’s stirring. Easy.', 'Little noises from the back.', 'One eye’s open. Don’t look at it.'], close: ['Both eyes. Both eyes.'], woke: ['And the baby’s up. Hear that? Everybody can.', 'The baby’s awake. So’s everybody.'], asleep: ['Gone again. Nobody breathe.', 'Back to sleep. Good.'], nag: ['Waaaah.', 'Waah. Waah.', 'WAAAH.'], slept: 'The baby slept the whole way', awake: 'The baby woke up' },
  dog: { who: 'the dog', off: ['Everybody in? Dog’s out cold. Off we go.', 'He was asleep before I’d found the keys. Off we go.', 'He’s got the whole back seat. Off we go.', 'Whatever you do, don’t say “walk”.'], stir: ['The dog’s got one ear up.', 'I heard a tail.', 'That was a yawn.'], close: ['That’s both ears.'], woke: ['Dog’s awake. He thinks we’re there.', 'Dog’s up. He’d like the window down.'], asleep: ['He’s lying down again.', 'He’s out. Look at that.'], nag: ['Woof.', 'Woof woof.', '(licks your ear)'], slept: 'The dog never moved', awake: 'The dog woke up' },
  grandpa: { who: 'Grandpa', off: ['He’s asleep already. Off we go.', 'He says he’s only resting his eyes. Off we go.', 'That’s Grandpa snoring. The car’s fine. Off we go.', 'Let him sleep. He’ll only want to help.'], stir: ['Grandpa’s stopped snoring. Careful.', 'He’s muttering back there.', 'The snoring’s stopped. That’s never good.'], close: ['He’s nearly upright.'], woke: ['Grandpa’s awake, and he knows a better way.', 'He’s up. Here come the directions.'], asleep: ['He’s off again. Mid-sentence.', 'Snoring. Thank goodness.'], nag: ['“I’d have taken the old road.”', '“This was all orchards.”', '“You want to be a lot further west.”'], slept: 'Grandpa snored the whole way', awake: 'Grandpa woke up' },
  cat: { who: 'the cat', off: ['Not a sound from the carrier. Off we go.', 'She’s stopped singing. Off we go, while it lasts.', 'The cat’s asleep. I’ve got the scratches to prove it.', 'Carrier’s belted in, cat’s asleep. Off we go.'], stir: ['The cat’s eyes are open. A bit.', 'Something moved in the carrier.', 'I heard the carrier creak.'], close: ['She’s looking right at me.'], woke: ['The cat’s awake. You’ll be hearing about it.', 'And that noise is the cat.'], asleep: ['She’s curled up again.', 'Quiet from the carrier. Good.'], nag: ['Mrrrrow.', 'MROW.', 'Mrow. Mrow. Mrow.'], slept: 'The cat slept the whole way', awake: 'The cat woke up' },
};
// Dealt like a pack of cards: every line in a list comes up before any of them does again, and it's never the same one twice running.
let lent = false; // when somebody else has the map (js/car.js says), it isn't yours, and the driver doesn't say it is
export const mapless = v => { lent = v; };
const packs = new Map(), without = new Map();
export function line(list) {
  if (lent) list = without.get(list) ?? without.set(list, list.filter(s => !/one with the map|your map/.test(s))).get(list);
  let left = packs.get(list); if (!left) packs.set(list, left = { cards: [], last: null });
  if (!left.cards.length) left.cards = [...list];
  const from = left.cards.length > 1 ? left.cards.filter(s => s !== left.last) : left.cards;
  left.last = from[Math.floor(Math.random() * from.length)]; left.cards.splice(left.cards.indexOf(left.last), 1); return left.last;
}
const times = n => ['', 'once', 'twice'][n] ?? n + ' times';
// The card's word on it: how often they woke up, and at what. If it wasn't the same thing every time, it's what did it last.
const AT = { tracks: 'at the tracks', gravel: 'on the gravel', honk: 'at the honking', turn: 'at the U-turn', ask: 'while you asked', still: 'while stopped' };
export const wokeUp = (awake, { woke, woken }) => `${awake} ${times(woke)}${AT[woken.at(-1)] ? `, ${new Set(woken).size > 1 ? 'last ' : ''}${AT[woken.at(-1)]}` : ''}`;
// And what lost the never lost stamp. There are three short lines to say it in, so with the driver picking as well it isn't said how often. Having the
// place circled is only ever asked for, on Good luck, so that's said first, and whatever else there was is all one.
export const lost = ({ uturns, asks, picks, circled, repeat }, two = false) => { // with the map on another phone it was the square they were told
  if (circled) return (two ? 'Was told the square' : 'Had it circled') + (uturns || asks || picks || repeat ? ', and got lost' : '');
  const did = [uturns && 'turned round', asks && 'asked', picks && 'driver picked'].filter(Boolean), often = [uturns, asks].filter(Boolean); if (picks && !often.length) return `The driver picked, ${times(picks)}`;
  const said = did.map((what, i) => (picks ? what : `${what} ${times(often[i])}`)).join(', '); return said ? said[0].toUpperCase() + said.slice(1) : 'Went past the same corner twice';
};
// Going Easy over the tracks is the right thing to do, though on a highway it's still a fair bump. Pressed as the wheels get there, it's no use.
export const overTracks = ({ hit, pace, slowed }) => (hit < 9 || (pace === 'easy' && slowed) ? LINES.railSoft : LINES.railHard);
// On the card at the end, about the way you went and the ways you didn't. It only says what's so: `gently` is the quick way as it
// goes for somebody who takes it at Easy where it's rough. Minutes are counted off the dash, where 17.9 is still 17,
// and the ones No hurry's let them off for going Easy are put back: the way they went is no shorter for those.
export function verdict({ path, minutes, shortcut, quick }, trip, who) {
  const mine = Math.floor(trip.clock + (trip.eased ?? 0)) - trip.start, good = Math.floor(minutes), went = way => way.join() === trip.roads.join(), quicker = mine < good && !went(path), The = who[0].toUpperCase() + who.slice(1);
  const road = !trip.woken?.some(Boolean) || trip.woken.some(k => k === 'gravel' || k === 'tracks'), noticed = trip.woke && road ? ` ${The} noticed.` : ''; // the way they went is only to blame if it was the road that woke them
  const g = shortcut ? quick.gently : null, rough = g && [g.gravel && 'on the gravel', g.tracks && 'over the tracks'].filter(Boolean).join(' and '), less = g && good - Math.floor(g.minutes);
  if (g && went(quick.path)) return trip.woke && road ? `That was the short way.${g.woke || !rough ? noticed : ` Easy ${rough}, and ${who} would’ve slept.`}` : `You took the short way${trip.woke ? '' : ', and gently enough'}.${quicker ? ' It was quicker, too.' : ''}`;
  if (quicker) return `Yours was quicker.${noticed}`;
  if (!g || (!rough && !g.repeat)) return null;
  if (g.woke) return `The short way’s rough. Even taken gently, it wakes ${who}.`;
  const saved = minutes - g.minutes; if (saved >= 1 && less > 0) return `There’s a way ${less} minute${less > 1 ? 's' : ''} quicker, ${g.repeat ? 'but it goes past the same corner twice' : `if you go easy ${rough}`}.`;
  return rough ? `The short way’s rough. Taken gently, it’s ${Math.abs(saved) < 1 ? 'about the same' : 'no quicker'}.` : null;
}
