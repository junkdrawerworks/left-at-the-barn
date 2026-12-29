// What the driver says. They have not looked at the map and they aren't going to.
export const LINES = {
  junction: ['Junction. Which way?', 'Here’s a junction. What’ll it be?', 'Coming up on something. Which way?', 'You’re the one with the map. Which way?', 'Decision time.', 'Road splits up here. Your call.', 'Well? Which way?'],
  wait: ['I’m stopped. Which way?', 'Take your time. I mean, don’t.', 'We’re just sitting here, you know.', 'I’m at the line. Any minute now.', 'It’s a map, not a novel.'],
  honk: ['He’s honking at us.', 'There’s someone behind us. He’s not happy.', 'Now we’re holding people up.'],
  picked: { left: 'Fine. I’m going left.', straight: 'Fine. Straight on, then.', right: 'Fine. I’m going right.' },
  noway: { left: ['There’s no left here. What else have you got?', 'Left? Into the field?'], straight: ['There’s no straight on. Left or right?', 'Can’t go straight. The road doesn’t.'], right: ['There’s no right here. What else have you got?', 'Right? That’s a ditch.'] },
  closed: ['That way’s shut. Is that on your map?', 'Road closed. Got another idea?', 'Barrier across it. Pick another.'],
  // Called too late to stop for: what's wrong with it, and what the driver's doing about it.
  tooLate: { left: 'No left here.', straight: 'No straight on here.', right: 'No right here.', closed: 'That way’s shut.' },
  going: { left: 'Too late, I’m going left.', straight: 'Too late, I’m going straight on.', right: 'Too late, I’m going right.' },
  confirm: { left: ['Left here. Got it.', 'Left it is.', 'Here’s your left.'], straight: ['Straight on. Got it.', 'Straight through, then.', 'Keeping on.'], right: ['Right here. Got it.', 'Right it is.', 'Here’s your right.'] },
  gravel: ['Gravel. Is this really the way?', 'Oh good. Gravel.', 'Hear that? That’s the paint.', 'This had better be a shortcut.'],
  smooth: ['Ah. Pavement.', 'That’s better.', 'My teeth thank you.'],
  railSoft: ['Nice and easy over the tracks.', 'Barely felt it.', 'Good call, slowing down.'],
  railHard: ['Tracks! You could’ve said.', 'Was that on the map?', 'That’s going to wake somebody.'],
  covered: ['Covered bridge. Hold your breath and make a wish.', 'Look at that. A covered bridge.'],
  bridge: ['River.', 'There’s the river.', 'Over the river.'],
  uturn: ['Not a word. We’re turning round.', 'Round we go. I’m not mad.', 'I knew it. I didn’t say anything, but I knew it.', 'Hang on to something.'],
  late: ['We’re late now. Just so you know.', 'Well, that’s the time gone.'],
  over: ['Take a minute. Not two.', 'I’ll stop. They might not like it back there.'],
  ask: ['We don’t need to ask.', 'I’m not asking. You ask.'],
  asked: ['They put an X on your map. I heard laughing.', '“You’re right here,” they said. Then they drew an X.', 'They knew exactly where we are. It’s marked.'],
  cantturn: ['Not here. Give me some road.'],
  same: ['We’ve been here before.', 'Haven’t we seen this already?', 'This looks familiar.'],
};
// By who's in the back.
export const BACK = {
  baby: { who: 'the baby', stir: ['The baby’s stirring. Easy.', 'Little noises from the back.'], woke: ['And the baby’s up. Hear that? Everybody can.', 'That did it. The baby’s awake.'], asleep: ['Gone again. Nobody breathe.', 'Back to sleep. Good.'], nag: ['Waaaah.', 'Waah. Waah.', 'WAAAH.'], slept: 'The baby slept the whole way.', awake: 'The baby woke up' },
  dog: { who: 'the dog', stir: ['The dog’s got one ear up.', 'I heard a tail.'], woke: ['Dog’s awake. He thinks we’re there.', 'And now there’s a dog in the front seat.'], asleep: ['He’s lying down again.', 'He’s out. Look at that.'], nag: ['Woof.', 'Woof woof.', '(licks your ear)'], slept: 'The dog never moved.', awake: 'The dog woke up' },
  grandpa: { who: 'Grandpa', stir: ['Grandpa’s stopped snoring. Careful.', 'He’s muttering back there.'], woke: ['Grandpa’s awake, and he knows a better way.', 'He’s up. Here come the directions.'], asleep: ['He’s off again. Mid-sentence.', 'Snoring. Thank goodness.'], nag: ['“I’d have taken the old road.”', '“This was all orchards.”', '“You want to be a lot further west.”'], slept: 'Grandpa snored the whole way.', awake: 'Grandpa woke up' },
  cat: { who: 'the cat', stir: ['The cat’s eyes are open. A bit.', 'Something moved in the carrier.'], woke: ['The cat’s awake. You’ll be hearing about it.', 'That’s the cat. That’s the noise.'], asleep: ['She’s curled up again.', 'Quiet from the carrier. Good.'], nag: ['Mrrrrow.', 'MROW.', 'Mrow. Mrow. Mrow.'], slept: 'The cat slept the whole way.', awake: 'The cat woke up' },
};
const last = {};
export function line(list, key = '') { // never the same one twice running
  if (typeof list === 'string') return list;
  let i = Math.floor(Math.random() * list.length); const k = key || list[0]; if (list.length > 1 && i === last[k]) i = (i + 1) % list.length; last[k] = i; return list[i];
}
