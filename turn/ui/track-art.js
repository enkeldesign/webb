// One landscape for the small Roadbook print, the wide Garage backdrop and
// the static wiki. Coordinates run from 0 to 240. Keep the landmark near
// (175, 42), clear of the car in the panorama and centred in the crop.
// No document IDs, external images, animation or race renderer required.
const sun = (x, y, r) => circle('sun', x, y, r);
const circle = (tone, x, y, r) => `<circle fill="@${tone}" cx="${x}" cy="${y}" r="${r}"/>`;
const shape = (tone, d) => `<path fill="@${tone}" d="${d}"/>`;
const line = (tone, width, d) => `<path fill="none" stroke="@${tone}" stroke-width="${width}" d="${d}"/>`;
const at = (x, y, scale, art) => `<g transform="translate(${x} ${y}) scale(${scale})">${art}</g>`;
const clouds = shape('cloud', 'M-2 26h12l6-6h10l10 6h21l7 3H-2zM69 43h8l6-4h22l5 4h39l-13 3H67zM186 22l10-4h9l5-4h17l8 6h8v4z');
const stars = shape('ice', 'M18 11h2v2h-2zM73 33h2v2h-2zM95 8h1v1h-1zM128 22h2v2h-2zM150 8h2v2h-2zM192 29h2v2h-2zM214 12h1v1h-1zM158 25h1v1h-1zM51 18h2v2h-2z');
const balloon = shape('red', 'M-4 9L-11 0-12-8-8-15 0-18 8-15 12-8 11 0 4 9z') +
  shape('cloud', 'M-1 9L-5-4-4-13 0-18 4-13 5-4 1 9z') + shape('wood', 'M-3 11h6l-1 4h-4z');
const mill = shape('slate', 'M-8 0L0-7 8 0 11 30H-11z') + shape('honey', 'M-8 2H2L4 29H-11z') +
  shape('cloud', 'M-2 8h4v5h-4zM-14 17h28v2h-28z') +
  line('wood', 4, 'M-21-10L21 10M10-21L-10 21') + line('haze', 2, 'M-21-11L21 9M9-21L-11 21') + circle('slate', 0, 0, 3);
const pine = shape('fir', 'M0 0L-7 20h3l-7 12h5l-8 14h28L6 32h5L4 20h3z');
const palm = shape('bark', 'M-1 0L-4 22-12 49H-5L0 22 2 0z') +
  shape('jungle', 'M0 0Q-23-14-31 6L-14 1-15 4 0 1Q-19 4-15 22L-7 11-8 8-5 10 0 2 12 13 13 9 20 17Q17 2 0 0') +
  shape('leaf', 'M0 0Q-2-20-20-17L-8-8-10-7 0 1 14-6 13-9 24-9Q13-18 0-2');
const acacia = shape('bark', 'M-2 30L0 15-12 4-9 4 1 11 3 6 5 6 4 12 15 3H18L3 17 2 30z') +
  shape('shadow', 'M-28 3L-17-2H-9L-5-5H11L23-2 27 3 21 5H-24z') +
  shape('canopy', 'M-27 2L-17-4H-9L-5-7H11L23-3 26 0 10 2 4 0-3 2z');
const cactus = shape('cactus', 'M-3 0V-12L-11-16V-29H-6V-19L-3-18V-36L0-39 3-36V-24L7-26V-33H12V-23L3-18V0z');
const crane = line('steel', 3, 'M-12 0L-6-12V-30L4-12 4 0M-25-30H27M-8-30V-46') +
  line('shade', 1.5, 'M-24-30L-8-45 26-30M-10-3L5-16M-6-16L4-3M20-30V-15') +
  shape('iron', 'M-26-33h17v6h-17zM17-16h6v5h-6z') + circle('glow', -8, -46, 1.5);

const landscapes = {
  countryside: [
    sun(144, 32, 18), clouds,
    shape('ridge', 'M0 45L40 58 79 48 101 53 130 43 169 56 210 50 240 45V96H0z'),
    shape('hill', 'M0 66Q30 34 100 66T240 58V96H0z'),
    shape('meadow', 'M0 57L104 77Q153 45 240 67V96H0z'),
    at(42, 38, .95, mill), at(122, 42, .56, mill), at(182, 29, 1.15, mill),
    shape('wheat', 'M0 69L120 82 206 62 240 68V96H0z'),
    shape('honey', 'M49 96L197 65 113 96zm99 0 57-30-31 30zm68 0L210 65l27 31z'),
    shape('grove', 'M0 59L13 43 28 65 38 59 59 77 163 96H0zM183 96L209 76 213 57 219 68 227 45 240 62V96z')
  ],
  cliffside: [
    sun(146, 34, 20), clouds,
    shape('ledge', 'M0 32L24 40 30 55 54 57 70 70H0zM98 68L129 55 141 56 152 67z'),
    shape('sea', 'M0 64H240V96H0z'), shape('surf', 'M0 68L154 67 156 71 107 73 125 76 29 75 119 71zM95 84L170 79 180 88z'),
    shape('foam', 'M73 81h37l-12 2H71zM128 69l17-19v19zm19-14 7 14h-7zM139 76h22l-5 2h-16z'),
    shape('glass', 'M127 71h28l-4 4h-18zM176 21h18v6h-18zM177 11h16v11h-16z'),
    shape('lamp', 'M180 14h9v6h-9z'), shape('tower', 'M178 25h14l4 40h-23z'),
    shape('vermilion', 'M174 12l11-8 11 8zM177 31h16l1 9h-18zM175 49h20l1 9h-22z'),
    shape('stone', 'M126 96L155 85 163 63 240 54V96zM0 67L14 71 39 96H0z'),
    shape('ledge', 'M165 65L179 64 169 96H144L160 85zM200 65l-17 31h12z'),
    shape('grass', 'M159 68L164 60 202 58 240 42V64z')
  ],
  lowlands: [
    sun(133, 27, 16), clouds,
    shape('tower', 'M0 57V30H15V43H31V24H42V17H49V24H54V57H78V39H90V48H111V33H121V50H149V43H162V59H191V41H204V23H212V16H221V23H226V42H240V69H0z'),
    shape('glass', 'M24 65V40H43V65H60V30H73V65H94V54H119V65H131V46H140V65H195V33H202V65H216V47H233V65z'),
    at(81, 25, .79, balloon), at(185, 26, 1.21, balloon),
    line('tower', 3, 'M134 70L147 43 159 70'), line('cloud', 3, 'M129 43a18 18 0 1 0 36 0 18 18 0 1 0-36 0'),
    line('cloud', 1.3, 'M129 43h36M147 25v36M134 30l26 26M134 56l26-26'), circle('red', 147, 43, 3),
    shape('hedge', 'M0 96V43L15 34 29 44 31 56 48 42 57 43 70 58 86 46 99 57 115 51 129 61 153 64 171 51 185 58 203 40 226 49 240 31V96z'),
    shape('grass', 'M0 65H240V96H0z'), shape('water', 'M0 69H140L44 86H0z'),
    shape('stone', 'M88 96L165 65H173L238 96z'),
    shape('wood', 'M193 51h5v24h-5zM216 48h7v36h-7zM100 54h5v26h-5z'),
    shape('leaf', 'M182 52L188 41 201 43 206 57 195 64 183 60zM205 40L217 32 232 38 237 56 222 68 204 58zM83 47L99 36 114 40 121 56 104 67 86 61z')
  ],
  beachfront: [
    sun(174, 33, 23), clouds,
    shape('jungle', 'M0 39L32 51 46 41 83 63H0zM122 63L141 52 153 53 172 64z'),
    shape('sea', 'M0 61H240V96H0z'), shape('surf', 'M0 74L167 65 144 71 210 69 240 96H0z'),
    shape('foam', 'M14 79L182 72 211 69 151 81 24 83z'), shape('dune', 'M0 92L139 80 240 59V96H0z'),
    at(52, 35, 1.04, palm), at(25, 16, 1.38, palm), at(207, 51, .57, palm),
    at(192, 30, 1.18, palm), shape('coral', 'M118 91L138 80 154 86zM157 61l7-21v21z'),
    shape('cream', 'M165 43L175 61H165zM155 63h22l-5 3h-13z')
  ],
  airport: [
    sun(157, 41, 22), clouds, shape('hill', 'M0 47L51 62 75 54 98 57 129 51 153 64 202 56 240 61V96H0z'),
    shape('steel', 'M0 69H240V96H0zM26 70V34H37V70zM205 72V53H213V72z'),
    shape('glass', 'M20 33L16 22H47L43 33zM201 53L197 45H220L216 53zM82 70L99 59H129L142 70z'),
    shape('amber', 'M16 20h31v3H16zM197 43h23v2h-23zM0 77L165 71 54 81zM54 96L187 71 98 96z'),
    shape('shell', 'M161 72L166 35H182L187 72zM152 18H196L192 26H156z'),
    shape('glass', 'M157 36L151 23H197L191 36zM182 36L187 72H176V36z'),
    shape('jet', 'M155 36H193V40H155zM172 8h3v11h-3zM168 17h12v3h-12z'),
    shape('cloud', 'M156 25h9l-3 8h-2zM169 25h4l-3 8h-4zM94 82H127L115 86H78zM173 82h28l16 5h-36z')
  ],
  savanna: [
    sun(159, 38, 27), shape('cloud', 'M0 16L70 20 27 23H0zM102 39L147 42H90zM170 14H240V22z'),
    shape('bluff', 'M0 54L41 49 81 58 126 44 131 44 145 56 171 52 240 63V90H0z'),
    shape('gold', 'M0 57L240 62V96H0z'), shape('water', 'M0 62L176 67 103 72 131 74 34 78 0 72z'),
    shape('earth', 'M0 69L98 85 240 60V96H0z'), at(31, 31, 1.1, acacia), at(121, 51, .4, acacia), at(188, 28, 1.39, acacia),
    shape('shadow', 'M0 78L68 93 210 64 240 60V96H0z'),
    shape('bark', 'M146 84L145 65 147 61 153 60 157 45 155 43 156 39 159 41 162 40 163 44 168 47 166 49 160 48 157 65 154 69 156 82 154 82 151 70 148 70 148 84z')
  ],
  harbor: [
    sun(150, 43, 21), clouds, shape('steel', 'M0 55H21V43H43V61H55V52H77V66H109V57H119V49H130V62H240V96H0z'),
    at(39, 68, 1.27, crane), at(144, 65, .68, crane), at(187, 67, 1.18, crane),
    shape('water', 'M0 69H240V96H0z'), shape('foam', 'M7 72L103 75 48 77zM147 73H204L155 75 175 79 136 78z'),
    shape('glow', 'M21 58H73V68H21zM187 58H240V68H187zM151 69H172L142 74zM140 79h27l-24 3z'),
    shape('shade', 'M0 81L90 96H0zM137 96L184 76 189 65H240V96z'), shape('iron', 'M185 75H208V87H172zM210 74H240V88H210z')
  ],
  'dead-canyon': [
    sun(153, 40, 23), clouds, shape('dust', 'M0 44L40 57 89 47 128 57 131 43H142L148 60 191 49 240 52V96H0z'),
    shape('wall', 'M0 17H20L26 40 39 44 46 68 87 87 0 96zM140 83L160 66 166 32 180 20 207 18 215 27 222 62 240 71V96H216L202 65 200 39 189 34 179 42 177 63 169 78 132 96z'),
    shape('layer', 'M0 22L20 21 24 38 0 46zM154 76L166 44 175 42 170 64zM166 33L182 20 208 18 213 28 186 26z'),
    shape('rim', 'M166 32L177 20 208 18 182 24zM0 15L21 16 24 20H0zM80 76L155 63 146 70z'),
    shape('shadow', 'M0 65L90 96H0zM116 96L176 75 213 82 240 53V96z'), at(51, 87, 1.25, cactus), at(143, 89, .78, cactus), at(212, 88, .53, cactus)
  ],
  caldera: [
    sun(150, 29, 18), shape('cloud', 'M181 40L171 21 141 12 120 13 85 2 72 0H165L190 12 188 20 191 33z'),
    shape('rock', 'M0 39L37 60 79 43 119 57 130 51 183 68 240 38V96H0z'),
    shape('basalt', 'M0 62L41 81 115 64 157 45 174 29 192 30 214 50 240 63V96H0z'),
    shape('lava', 'M110 67L155 49 176 29 193 30 213 54 197 44 184 35 174 54 161 61 184 68 115 75 192 80 215 96H123L86 74 168 67 150 61 172 43 176 35z'),
    shape('flame', 'M173 30L181 21 184 27 191 23 193 31zM191 77L122 74 175 67 151 61 172 48 157 61 183 68 141 74zM162 20l5 3-5-1zM198 16l-5 6 2-6zM206 24l-4 3v-3z'),
    shape('cinder', 'M0 55L30 73 41 60 54 76 109 96H0zM154 96L196 79 215 74 237 52 240 62V96z')
  ],
  'midnight-city': [
    circle('pink', 159, 33, 24),
    shape('steel', 'M0 28H14V49H98V30H109V21H117V42H128V54H149V35H154V55H197V31H212V42H240V96H0z'),
    shape('tower', 'M0 54H25V21H47V48H59V30H77V57H120V33H141V61H163V27H174V13L194 6V48H204V23H228V57H240V96H0z'),
    line('cyan', 2, 'M25 51V21H47M65 41H73M65 46H73M122 37H139M122 42H139M180 49V16L194 11M208 26H218M208 30H218M208 34H218'),
    line('pink', 3, 'M42 25V53M170 29V57M190 16V52M222 24V52'),
    shape('shade', 'M0 58L240 64V96H0zM141 66V49H154V68zM186 69V51H232V69z'),
    shape('violet', 'M0 72L163 60 240 80 190 96H89z'),
    shape('shade', 'M0 77L163 60 240 89V96H0z'),
    shape('pink', 'M161 61L120 96H90zM163 61L218 96H211zM0 61L112 60 0 65z'),
    shape('cyan', 'M163 61L186 96H176zM143 52H154V55H143zM189 55H226V58H189z')
  ],
  mountain: [
    stars, circle('ice', 147, 25, 13),
    shape('ridge', 'M0 51L40 12 75 48 98 25 139 62 182 14 196 31 208 20 240 51V96H0z'),
    shape('snow', 'M0 54L40 12 24 48 44 36 63 60 118 68 182 14 169 50 194 40 230 82 240 96H0z'),
    shape('ice', 'M20 32L40 12 63 38 41 25 37 33 36 24zM144 46L182 14 196 31 180 25 172 39 170 30zM0 96L240 59V96z'),
    at(23, 24, 1.6, pine), at(53, 47, 1.3, pine), at(208, 38, 1.3, pine), at(191, 55, .91, pine), at(135, 49, .86, pine),
    line('steel', 2, 'M0 6L240 47M162 34V44'), shape('gondola', 'M151 45L155 41H171L175 45V61L171 65H155L151 61z'),
    shape('glass', 'M153 46H162V56H153zM164 46H173V56H164z'), shape('light', 'M154 47h4l-4 7zM165 47h4l-4 7z')
  ],
  polaris: [
    stars, shape('violet', 'M0 4L43 27 102 11 173 25 233 4 240 14 178 32 103 17 41 31 0 9z'),
    shape('aurora', 'M0 13L40 39 95 14 149 34 181 29 235 1 191 30 152 43 92 19 39 43 0 21z'),
    shape('frost', 'M118 29L151 39 191 30 152 43zM40 43L92 19 69 31z'),
    shape('shadow', 'M0 43L26 37 61 60 112 39 152 65 184 40 212 56 240 37V96H0z'),
    shape('water', 'M0 62H240V96H0z'), shape('blue', 'M0 47L56 52 68 77 0 90zM155 81L175 46 189 54 206 39 222 49 240 45V96z'),
    shape('ice', 'M0 47L56 52 16 55 12 78zM155 81L175 46 173 74 189 54 206 39 193 72 222 49 215 77zM87 71L124 55 141 71z'),
    shape('snow', 'M0 70L48 72 66 77 0 80zM140 96L178 74 215 80 240 69V96zM86 89L109 78 139 86z'),
    shape('wake', 'M53 88L112 73 92 85zM130 75L160 69 150 76z')
  ]
};

export function trackArt(id, panorama = false) {
  if (!Object.hasOwn(landscapes, id)) return '';
  const frame = panorama ? '0 0 240 96' : '111 0 110 96';
  const painting = landscapes[id].join('').replace(/@([a-z]+)/g, `var(--turn-${id}-$1)`);
  return `<svg class="turn-landscape" viewBox="${frame}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" style="--sky:var(--turn-${id}-sky);--horizon:var(--turn-${id}-horizon)">${painting}</svg>`;
}
