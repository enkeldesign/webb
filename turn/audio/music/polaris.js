import { bars, makeSection, makeSong } from './song-tools.js';

// A three-note call over a rolling eighth-note pulse. Leave the high register
// open between replies so the route chimes have space.
const pulse = bars(
  'KH - H - S - H K - K H - SH - H -',
  'K - H - SH - K - K - H K S - OH -',
  'KH - H - S - H K - K H - SH - H -',
  'K - H - SH - K - K - H - S S OH -'
);
const tide = bars(
  'B1 = - B2 - B1 = - B1 = - B2 - B1 = -',
  'G1 = - G2 - G1 = - G1 = - D2 - G2 = -',
  'D2 = - D3 - D2 = - D2 = - A2 - D3 = -',
  'A1 = - A2 - A1 = - A1 = - E2 - A2 = -'
);

const tune = makeSection({
  name: 'tune', leadVoice: 'pluck', bassVoice: 'synth', arpVoice: 'glass', drumKit: 'night',
  harmony: ['Bm9', 'Gmaj7', 'Dadd9', 'A'],
  lead: bars(
    'B4 = - F#5 = - E5 = = - - - - - D5 -',
    'B4 = - F#5 = - D5 = = - - - A4 - B4 -',
    'A4 = - E5 = - D5 = = - - - - - A4 -',
    'C#5 = = - B4 - A4 = - - E4 - A4 - C#5 -'
  ),
  bass: tide,
  arp: bars(
    '- - F#3 - B3 - - - C#4 - F#4 - D4 - B3 -',
    '- - G3 - B3 - - - D4 - F#4 - D4 - B3 -',
    '- - F#3 - A3 - - - D4 - E4 - D4 - A3 -',
    '- - E3 - A3 - - - C#4 - E4 - C#4 - A3 -'
  ),
  drums: pulse
});

const bridge = makeSection({
  name: 'bridge', leadVoice: 'picked', bassVoice: 'warm', arpVoice: 'soft', drumKit: 'night',
  harmony: ['Em7', 'Gmaj7', 'Bm', 'F#7'],
  lead: bars(
    'G4 = = = - - B4 - D5 = = - E5 - D5 -',
    'B4 = = = - - A4 - G4 = = - F#4 - G4 -',
    'F#4 = = - B4 - D5 - F#5 = = - E5 - D5 -',
    'C#5 = = - A#4 = = - F#4 - A#4 - C#5 - E5 -'
  ),
  bass: bars(
    'E2 = = - - - E2 - B2 = - - E2 - G2 -',
    'G1 = = - - - G2 - D2 = - - G2 - A2 -',
    'B1 = = - - - B2 - F#2 = - - B2 - A2 -',
    'F#2 = = - - - C#2 - F#2 - C#2 - F#2 - A#1 -'
  ),
  arp: bars(
    'E3 - B3 - D4 - G4 - E4 - D4 - B3 - G3 -',
    'G3 - B3 - D4 - F#4 - D4 - B3 - G3 - D4 -',
    'B3 - D4 - F#4 - B4 - F#4 - D4 - B3 - F#3 -',
    'F#3 - A#3 - C#4 - E4 - F#4 - E4 - C#4 - A#3 -'
  ),
  drums: bars(
    'K - - - - - H - SH - - - K - H -',
    'K - - - - - H - SH - - K - - OH -',
    'K - - - K - H - SH - - - K - H -',
    'K - H - S - H - K - SH - S S OH -'
  )
});

const chorus = makeSection({
  name: 'chorus', leadVoice: 'pulse', bassVoice: 'synth', arpVoice: 'soft', drumKit: 'electro',
  harmony: ['Bm7', 'Gmaj7', 'D', 'Asus4'],
  lead: bars(
    'B4 = - F#5 = - A5 = = - F#5 - E5 - D5 -',
    'B4 = - D5 = - F#5 = = - G5 - F#5 - D5 -',
    'A4 = - D5 = - A5 = = - F#5 - E5 - D5 -',
    'E5 = = = D5 = C#5 = A4 = - - E4 - A4 -'
  ),
  bass: tide,
  arp: bars(
    'B3 - D4 - F#4 - A4 - B4 - A4 - F#4 - D4 -',
    'G3 - B3 - D4 - F#4 - G4 - F#4 - D4 - B3 -',
    'D3 - A3 - D4 - F#4 - A4 - F#4 - D4 - A3 -',
    'A3 - D4 - E4 - A4 - E4 - C#4 - A3 - E3 -'
  ),
  drums: pulse
});

export const POLARIS_SONG = makeSong({
  id: 'polaris', name: 'Polar Night', key: 'B minor', style: 'Arctic synthpop', bpm: 132,
  sections: [tune, bridge, chorus],
  arrangement: ['tune', 'tune', 'bridge', 'chorus', 'bridge', 'chorus']
});
