import { carriers } from './atlas.js';
const svg=(body,view='0 0 24 24',css='icon')=>`<svg aria-hidden="true" class="${css}" viewBox="${view}" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const paths={
  pause:'M8 5v14M16 5v14', arrow:'M4 12h16m-7-7 7 7-7 7', down:'m6 9 6 6 6-6',
  close:'m5 5 14 14m0-14L5 19',check:'m4 12 5 5L20 6',
  clock:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 4v5l3 2',
  search:'M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14m5 12 6 6',
  info:'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18m0 8v5m0-9v.4',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
  send:'M3 4l18 8-18 8 3-8Zm3 8h9',
  globe:'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20m0 0C6 8 6 16 12 22c6-6 6-14 0-20M2 12h20',
  package:'m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v9M8 5l8 5v4',
  pin:'M5 10C5 1 19 1 19 10c0 5-7 11-7 11s-7-6-7-11Zm7-3a2.5 2.5 0 1 0 .01 0',
  jet:'m2 14 8-5V4q2-5 4 0v5l8 5v3l-8-3v4l2 2v2l-4-1-4 1v-2l2-2v-4l-8 3z',
  lorry:'M2 5h13v11H2Zm13 3h4l3 5v3h-7ZM5 18a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0m5 0a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0m7 0a1.5 1.5 0 1 1 3 0 1.5 1.5 0 1 1-3 0M5 9h6',
  van:'M2 16V5h13v11m0-8h4l3 5v3H2m3 1a2 2 0 1 0 4 0 2 2 0 1 0-4 0m11 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  plus:'M12 5v14M5 12h14',
  help:'M8 8a4 4 0 1 1 6 3.5q-2 .5-2 3M12 19v.2',
};
const art={
  coin:'<circle cx="24" cy="25" r="20" fill="#e28c14"/><circle cx="24" cy="22" r="19" fill="#ffdc4a"/><circle cx="24" cy="22" r="13" fill="#ffba1c" stroke="#dc7a0b" stroke-width="2"/><path d="M22 14h5v16h-5z" fill="#fff394" stroke="none"/><path d="M10 16q3-8 12-9" stroke="#fff9cd" fill="none" stroke-width="3"/>',
  star:'<path d="M24 3 31 16 46 19 35 30 37 45 24 38 11 45 13 30 2 19 17 16Z" fill="#ffcf31"/><path d="m24 7 4 12-4 5L8 20l11-1z" fill="#fff6a2" stroke="none"/>',
  sun:'<path d="m24 1 5 6 8-2 2 8 8 3-4 8 4 7-8 4-2 8-8-2-5 6-5-6-8 2-2-8-8-4 4-7-4-8 8-3 2-8 8 2Z" fill="#ff991b" stroke="none"/><circle cx="24" cy="24" r="15" fill="#ffd52f" stroke="#ffe884"/><path d="M14 21q1-6 9-8" fill="none" stroke="#fffbd0"/>',
  map:'<path fill="#fff0b7" d="m3 13 13-6 16 6 13-5v31l-13 5-16-5-13 5Z"/><path fill="#68c488" stroke="none" d="M6 15 16 11v24L6 40zm25 2 10-4v24l-10 4Z"/><path d="m16 10 1 26m15-21v26" stroke-width="1" opacity=".3"/><path d="m7 31 9-6 15 7 10-12" fill="none" stroke="#277ec1" stroke-width="3"/><path fill="#fc5841" d="M24 29S13 19 13 12a11 11 0 1 1 22 0c0 7-11 17-11 17Z"/><circle cx="24" cy="12" r="4" fill="white" stroke="none"/>',
  garage:'<path d="M6 38 23 21Q19 3 38 4l-8 8 6 6 9-8q2 17-15 17L13 44q-10 3-7-6Z" fill="#aeddf2"/><path d="M8 5 3 10l8 10 4-1 18 22 6-6-21-19 1-4Z" fill="#f2faff"/><path d="m23 30 8-8 13 12q3 10-8 10Z" fill="#ff7f2e"/><circle cx="11" cy="39" r="2" fill="#365573" stroke="none"/>',
  depot:'<path d="M6 16h36v27H6z" fill="#fff0bd"/><path d="M2 17 24 4l22 13v5H2Z" fill="#f85b3c"/><path fill="#527797" d="M12 28h23v15H12z"/><path fill="#ffce40" d="M13 11h22v13H13z"/><path d="m14 13 10 6 10-6" fill="none" stroke-width="2"/>',
  bolt:'<path d="M29 2 6 28h14l-2 18 23-28H26Z" fill="#ffd438"/><path d="m27 6-16 20h4z" stroke="none" fill="#fff493"/>',
  truck:'<path d="M2 14h27v22H2Z" fill="#ffb512"/><path d="M29 20h9l8 10v6H29Z" fill="#ffcd33"/><path fill="#c6f2ff" d="M30 21h7l6 8H30Z"/><path d="M4 15h23" stroke="#ffed87"/><path d="M3 31h24" stroke="#f66326"/><circle cx="11" cy="36" r="5" fill="#d2e0e5" stroke-width="4"/><circle cx="37" cy="36" r="5" fill="#d2e0e5" stroke-width="4"/><path d="M9 20h13v8H9z" fill="#fff" stroke="none"/><path d="m9 21 6 4 7-4" stroke="#ffbb22" stroke-width="1.5" fill="none"/>',
};
export function icon(name) {
  if(paths[name])return svg(`<path d="${paths[name]}" stroke="currentColor" stroke-width="${name==='pause'?4:2.4}" stroke-linecap="round" stroke-linejoin="round"/>`);
  return svg(`<g stroke="#142f49" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">${art[name]}</g>`,'0 0 48 48','art '+name);
}
export function logo() {
  return `<span class="logo">${svg('<g stroke="#162f4b" stroke-width="3" stroke-linejoin="round"><path fill="#ffbf1e" d="M6 8h49l-6 29H18l2-8h-7l-2-6h10l1-3H9l-3-5h17l1-3H8Z"/><path fill="#fff9df" d="M23 8h33l-4 7-16 10-13-11Z"/><path d="m20 33 11-10m17 10-7-10" stroke-width="2"/></g>','0 0 58 45')}<b>POSTAL</b></span>`;
}

export function cargo(brand) {
  const color=['#2583d9','#ffdd15','#49b742','#ec3042','#55d0e7','#9767d7'][brand];
  return svg(`<ellipse cx="46" cy="56" rx="34" ry="5" fill="#253b571b"/>
    <g stroke="#814924" stroke-width="2" stroke-linejoin="round">
      <path fill="#eea854" d="m13 15 36-9 25 11v31L40 59 13 46Z"/>
      <path fill="#cb7837" d="M40 28 74 17v31L40 59Z"/>
      <path fill="#ffd18a" d="m13 15 36-9 25 11-34 11Z"/>
    </g>
    <path d="m23 13 11-3 29 11v16l-5-1-6 5V24Z" fill="${color}"/>
    <path d="M25 14 34 11 60 21l-8 2Z" fill="white" opacity=".26"/>
    <path d="m18 25 17 8v15l-17-8Z" fill="#fff7df"/>
    <path d="m21 30 9 4m-9-1 6 3m-6 0 11 5" stroke="#735443" stroke-width="1.5"/>
    <path d="m61 46 8-3m-8 2v-4m4 3v-4m4 3v-5" stroke="#743a23" stroke-width="1.5"/>
    ${brand===4?'<path stroke="#fff" stroke-width="2.5" d="M57 25v10m-5-7 10 4m-10 0 10-5"/>':''}`,'0 0 88 64','parcel');
}
export function logoTag(i) {
  const name=carriers[i].name;
  return `<span class="brand b${i}" style="--brand:${carriers[i].color}">${i===3?'<strong>DB</strong> Stänker':name}</span>`;
}
