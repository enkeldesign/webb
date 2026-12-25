// Three postal districts. Each entry describes a depot, a landscape, its
// local round in clockwise order, and a signature cargo for the mail room.
function county(name, hub, terrain, cargo, towns, x, y) {
  return { name, hub, terrain, cargo, towns: towns.split('|'), x, y };
}

export const counties = [
  county('Västernorrland','Sundsvall','coast','Woodcut prints','Matfors|Timrå|Söråker|Alnö|Njurunda|Stöde',63,46),
  county('Jämtland','Östersund','alpine','Hand-knit mittens','Åre|Strömsund|Bräcke|Sveg|Funäsdalen|Järpen',37,38),
  county('Västerbotten','Umeå','river','Cloudberry jam','Storuman|Lycksele|Skellefteå|Holmsund|Nordmaling|Vilhelmina',76,31),
  county('Norrbotten','Luleå','snow','Kiruna camera film','Abisko|Kiruna|Pajala|Haparanda|Piteå|Jokkmokk',81,17),
  county('Gävleborg','Gävle','coast','Coffee beans','Ljusdal|Hudiksvall|Söderhamn|Hofors|Sandviken|Bollnäs',58,57),
  county('Dalarna','Falun','river','Painted horses','Mora|Älvdalen|Rättvik|Avesta|Borlänge|Leksand',39,55),
  county('Värmland','Karlstad','forest','Poetry collections','Torsby|Hagfors|Filipstad|Kristinehamn|Säffle|Arvika',23,64),
  county('Stockholm','Stockholm','isles','Première tickets','Sigtuna|Norrtälje|Vaxholm|Nynäshamn|Södertälje|Solna',66,68),
  county('Uppsala','Uppsala','farm','University theses','Heby|Tierp|Östhammar|Knivsta|Bålsta|Enköping',62,62),
  county('Södermanland','Nyköping','farm','Garden seeds','Eskilstuna|Strängnäs|Trosa|Oxelösund|Katrineholm|Flen',54,72),
  county('Örebro','Örebro','forest','Leather boots','Hällefors|Nora|Lindesberg|Kumla|Askersund|Karlskoga',38,67),
  county('Västmanland','Västerås','river','Brass fittings','Fagersta|Norberg|Sala|Hallstahammar|Köping|Arboga',49,65),
  county('Östergötland','Linköping','farm','Model aircraft','Motala|Finspång|Norrköping|Söderköping|Kisa|Mjölby',46,77),
  county('Gotland','Visby','isles','Saffron buns','Kappelshamn|Fårösund|Slite|Ljugarn|Hemse|Klintehamn',73,83),
  county('Västra Götaland','Göteborg','coast','Harbour charts','Strömstad|Trollhättan|Skövde|Borås|Alingsås|Lysekil',19,76),
  county('Halland','Halmstad','coast','Surf wax','Kungsbacka|Varberg|Ullared|Hyltebruk|Laholm|Falkenberg',21,85),
  county('Skåne','Malmö','farm','Apple cordial','Helsingborg|Hässleholm|Kristianstad|Ystad|Trelleborg|Lund',26,95),
  county('Blekinge','Karlskrona','isles','Ship in a bottle','Olofström|Ronneby|Jämjö|Sturkö|Sölvesborg|Karlshamn',44,93),
  county('Kronoberg','Växjö','forest','Crystal goblets','Ljungby|Alvesta|Åseda|Lessebo|Tingsryd|Älmhult',37,87),
  county('Jönköping','Jönköping','river','Matchbox sets','Mullsjö|Gränna|Tranås|Eksjö|Värnamo|Gislaved',34,81),
  county('Kalmar','Kalmar','coast','Öland wool','Vimmerby|Västervik|Oskarshamn|Borgholm|Mörbylånga|Nybro',54,87),
];
export const districts = ['North','Central','South'];
export const district = id => Math.floor(id / 7);

export const overseas = [
  ['Europe','Oslo','Helsinki','Tallinn','Warsaw','Berlin','København'],
  ['East Asia','Seoul','Sapporo','Tokyo','Taipei','Hong Kong','Shanghai'],
  ['Americas','Vancouver','Chicago','Montréal','New York','Miami','Mexico City'],
  ['Africa','Casablanca','Tunis','Cairo','Nairobi','Cape Town','Dakar'],
  ['Oceania','Perth','Darwin','Brisbane','Auckland','Sydney','Melbourne'],
  ['South America','Lima','Bogotá','Recife','São Paulo','Buenos Aires','Santiago'],
];

export const modes = [
  { title:'Local', fleet:'Van', seats:2, rate:1, verb:'Collect and deliver around one depot.' },
  { title:'Regional', fleet:'Truck', seats:3, rate:1.2, verb:'Link all seven depots in one district.' },
  { title:'National', fleet:'Lorry', seats:3, rate:1.3, verb:'Cross Sweden between districts.' },
  { title:'Global', fleet:'Jet', seats:3, rate:1.5, verb:'Fly to six overseas destinations at a time.' },
];

// Names and logos in this universe are fictional.
export const carriers = [
  { name:'Nordpost', color:'#1562bc', mark:'wing', goods:'Parcel', rule:'Full load pays 15 extra per Nordpost parcel.' },
  { name:'DLH', color:'#cc3626', mark:'speed', goods:'Express', rule:'Short deadline. Deliver first for 25 extra.' },
  { name:'Brung', color:'#087b54', mark:'leaf', goods:'Flowers', rule:'Earn 25 extra for a neighbour on the same run.' },
  { name:'DB Stänker', color:'#cf2939', mark:'crate', goods:'Freight', rule:'A big payout for two cargo slots.' },
  { name:'Frost', color:'#087798', mark:'ice', goods:'Chilled', rule:'Deliver within 6 seconds of loading for 35 extra.' },
  { name:'Luft', color:'#7743af', mark:'air', goods:'Air letter', rule:'Mix with two other carriers for 40 extra.' },
];

// Node 6 is always the depot. A route is identified by its origin and scale.
// National departures rotate through the other 14 hubs over the week.
export function points(s, hub, mode) {
  if (mode === 0) return counties[hub].towns;
  if (mode === 3) return overseas[s.world].slice(1);
  const local = district(hub);
  if (mode === 1) return counties.slice(local*7, local*7+7).filter(c => c !== counties[hub]).map(c => c.hub);
  // The first linehaul serves Stockholm via Gävle. Saved routes in the
  // original day-one game were all local.
  const rotation=s.day===1 ? 0 : s.day-3;
  const others = [1,2].flatMap(d => [0,1,2].map(i => ((local+d)%3)*7 + (rotation + 3*i+7)%7));
  return others.map(id => counties[id].hub);
}

export function link(s, hub, mode, point) {
  const town = points(s,hub,mode)[point];
  return { hub, mode, point, town, to:counties.findIndex(c => c.hub === town) };
}
