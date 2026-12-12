export const BLOOD_MAX = 100;
export const TOOL_PLANE_Z = 0.055;
export const TIP_RADIUS = 0.009;
export const WARN_PAD = 0.022;
export const GRAB_RADIUS = 0.075;
export const MAX_STEP_PER_FRAME = 0.058;
export const CUT_REACH = 0.075;
export const NICK_BAND = 0.056;
export const STITCH_HIT_RADIUS = 0.036;
export const STAMP_TIME = 3.1;
export const FINALE_TIME = 3.6;
export const HIT_STOP = 0.072;

export const DEFAULT_DIFFICULTY = 'doctor';

export const DIFFICULTIES = {
  intern: {
    id: 'intern',
    label: 'Intern',
    subtitle: 'Wider paths and longer openings. Ideal for a first shift.',
    openDrip: 0.45,
    metalBlood: 7,
    nickBlood: 2,
    channelScale: 1.24,
    twistStrength: 0.55,
    cutBand: 0.038,
    parMult: 1.35,
    scoreMult: 0.85,
  },
  doctor: {
    id: 'doctor',
    label: 'Doctor',
    subtitle: 'Standard timing. One emergency cover-up. No witnesses.',
    openDrip: 0.8,
    metalBlood: 11,
    nickBlood: 3,
    channelScale: 1.05,
    twistStrength: 1.0,
    cutBand: 0.032,
    parMult: 1.0,
    scoreMult: 1.0,
  },
  surgeon: {
    id: 'surgeon',
    label: 'Surgeon',
    subtitle: 'Tight margins, quick hazards. The board is watching.',
    openDrip: 1.35,
    metalBlood: 16,
    nickBlood: 5,
    channelScale: 0.94,
    twistStrength: 1.3,
    cutBand: 0.028,
    parMult: 0.85,
    scoreMult: 1.35,
  },
};

export const PART_PAR = {
  ear: 10,
  tongue: 9,
  shoulder: 13,
  back: 12,
  stomach: 16,
  knee: 15,
  foot: 12,
  head: 16,
};

export const PAR_SECONDS = Object.values(PART_PAR).reduce((sum, part) => sum + part, 0);

export function getDifficulty(id) {
  return DIFFICULTIES[id] || DIFFICULTIES[DEFAULT_DIFFICULTY];
}
