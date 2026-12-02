// Seed -> a song title and a made-up act, the way Demoseed names its demos.
import { Rng, hashSeed } from './rng.js';

const ADJ = ['Borrowed', 'Slow', 'Paper', 'Salt', 'Midnight', 'Crooked', 'Velvet', 'Tin', 'Second', 'Feral', 'Honest', 'Low', 'Golden', 'Stray', 'Quiet', 'Rented', 'Half', 'Blue', 'Wild', 'Patchwork', 'Mongrel', 'Sideways', 'Hollow', 'Lucky', 'Burnt', 'Soft', 'Loose', 'Northern', 'Plastic', 'Holy'];
const NOUN = ['Kennel', 'Weather', 'Motel', 'Parade', 'Signal', 'Orchard', 'Machine', 'Sermon', 'Tide', 'Arcade', 'Harvest', 'Static', 'Carnival', 'Engine', 'Lantern', 'Avenue', 'Mirror', 'Pedigree', 'Garden', 'Radio', 'Bones', 'Postcard', 'Fever', 'Almanac', 'Runway', 'Chapel', 'Circuit', 'Leash', 'Atlas', 'Hours'];
const VERB = ['Chasing', 'Burying', 'Counting', 'Feeding', 'Walking', 'Losing', 'Teaching', 'Naming', 'Borrowing', 'Following'];
const ACT1 = ['The', 'Los', 'DJ', 'Little', 'Big', 'Saint', 'Dr.', 'MC', 'Uncle', 'Sister'];
const ACT2 = ['Strays', 'Crossbreeds', 'Half-Tones', 'Mutts', 'Hybrids', 'Pinheads', 'Patchcords', 'Underdogs', 'Litter', 'Pound', 'Kennel Club', 'Mixed Signals', 'Runts', 'Good Boys', 'Howlers'];

export function nameSong(seed) {
  const R = Rng(hashSeed(seed, 9001));
  const kind = R.f();
  let title;
  if (kind < 0.5) title = R.pick(ADJ) + ' ' + R.pick(NOUN);
  else if (kind < 0.7) title = R.pick(VERB) + ' the ' + R.pick(NOUN);
  else if (kind < 0.85) title = R.pick(NOUN) + ' of ' + R.pick(NOUN);
  else title = R.pick(ADJ) + ' ' + R.pick(ADJ) + ' ' + R.pick(NOUN);
  const a = R.pick(ACT1), act = (a === 'The' || a === 'Los' ? a + ' ' + R.pick(ACT2) : a + ' ' + R.pick(ACT2).replace(/s$/, ''));
  return { title, act };
}
