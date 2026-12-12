// The chart, the tool in the player's hand and the scoring rules share this order.
const rounds = ['Routine complaints', 'Mechanical issues', 'Patient interference', 'Second opinion'];

function procedure(round, steps, finding, objection, objective, hint) {
  return { round, roundTitle: rounds[round - 1], steps, finding, objection, objective, hint };
}

export const procedures = {
  ear: procedure(1, ['cut', 'extract'],
    'Hearing restored.', 'I heard you the first time.', 'Finish in one wave cycle',
    'Drag the pink plug behind the gold wave into the mint tray.'),
  tongue: procedure(1, ['untie'],
    'Tongue released against medical advice.', 'Right. First of all—', 'Leave the wrong tail alone',
    'Pull the glowing tail. Follow the gold ring around both loops.'),
  knee: procedure(2, ['cut', 'extract', 'stitch'],
    'Hinge removed. Squeak persists.', 'That’s my other knee.', 'Carry the gear in one pull',
    'Wait for the bar to swing away. Drag the gear around the bend into the mint tray.'),
  shoulder: procedure(2, ['choose', 'cut', 'extract', 'stitch'],
    'Chip identified as lightly salted.', 'That was for later.', 'Take the narrow route',
    'Guide the chip around the corner into the mint tray.'),
  back: procedure(2, ['cut', 'compress', 'stitch'],
    'Posture reset to factory settings.', 'Can you put it back on slouch?', 'Latch on the first squeeze',
    'Pull the gold band to the striped stops. Hold until it clicks.'),
  stomach: procedure(3, ['cut', 'lure', 'extract', 'stitch'],
    'Butterfly released. No forwarding address.', 'We were getting serious.', 'Carry it between hiccups',
    'Drag the butterfly to the mint tray after the jaws open. The flower is safe.'),
  foot: procedure(3, ['cut', 'extract'],
    'Furniture at fault. Table denies contact.', 'It followed me upstairs.', 'Park in the bay for a crossing',
    'Drag the brick to the side bay. Let the table cross, then dash to the tray.'),
  head: procedure(4, ['cut', 'extract'],
    'First opinion recovered: “I’m fine.”', 'I’d like a second opinion.', 'File without a rejection',
    'Follow the pulse. Hold the thought in the side ring through DENIED to open the tray.'),
};

export function stepFor(c) {
  if (c.stage === 'closed') return c.id === 'shoulder' && !c.route ? 'choose' : 'cut';
  if (c.stage === 'extracted') return 'stitch';
  if (c.id === 'stomach' && !c.twistState.lured) return 'lure';
  if (c.id === 'back') return 'compress';
  if (c.id === 'tongue') return 'untie';
  return 'extract';
}

export function hintFor(c) {
  const s = c.twistState;
  switch (stepFor(c)) {
    case 'choose': return 'Short cut, tight turn. Longer cut, more clearance.';
    case 'cut': return c.cutDir ? 'Continue from the glowing dot.' : 'Hold either ring and trace the dashed line.';
    case 'untie': return s.tug ? 'Wrong end. Kieran has already lodged a complaint.' : c.proc.hint;
    case 'compress': return s.dwell ? 'Hold steady until the green band fills.' : c.proc.hint;
    case 'lure': return s.following ? 'Now lead the butterfly back to the mint ring.' : 'Drag the flower to the butterfly.';
    case 'stitch': return c.id === 'back' ? 'Sew the two brackets together along the glowing dots.' :
      'Drag from a glowing end, zigzagging through the dots.';
    case 'extract':
      if (c.returning) return 'Back to the start. Grab the piece again.';
      if (c.id === 'stomach' && (s.warning || s.striking)) return 'Hiccup! Wait on the flower until the teeth open.';
      if (c.id === 'head' && s.filed) return s.down ? 'Approved. Wait for the stamp to lift.' : 'Tray open. File the thought.';
      if (c.id === 'foot' && s.parked && !s.striking) return 'Table clear. Take the brick to the tray!';
      return c.proc.hint;
  }
}

export function updateAvailability(list, pending, headUnlocked) {
  const round = Math.min(...list.filter(c => !c.done).map(c => c.proc.round));
  for (const c of list) {
    c.resume = pending === c && !c.done;
    c.locked = !c.done && (c.proc.round !== round || Boolean(pending && pending !== c) ||
      (c.id === 'head' && !headUnlocked));
  }
}

export function awardsFor(c, par) {
  const s = c.twistState;
  const signature = {
    ear: s.firstWave === s.waveIndex,
    tongue: !s.wrongTail,
    knee: s.grabs === 1,
    shoulder: c.route === 'short',
    back: !s.rebounds,
    stomach: !s.hiccups,
    foot: s.parked,
    head: !s.rejected,
  };
  return [!c.partHits && !c.partNicks, Boolean(signature[c.id]), c.partTime <= par];
}
