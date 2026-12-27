export const venues = [
  [
    [
      "MEO Arena",
      "Parque das Nações",
      -9.093901,
      38.768468,
      "altice arena pavilhão atlântico meo",
    ],
    [
      "Estádio da Luz",
      "Benfica",
      -9.1838,
      38.7525,
      "slb sport lisboa e benfica",
    ],
    [
      "Estádio José Alvalade",
      "Campo Grande",
      -9.1598,
      38.761,
      "sporting scp alvalade",
    ],
    [
      "NOS Alive · Passeio Marítimo de Algés",
      "Algés",
      -9.2311,
      38.6972,
      "nos alive optimus alive festival",
    ],
    [
      "Coliseu dos Recreios",
      "Restauradores",
      -9.140351,
      38.716644,
      "coliseu lisboa",
    ],
    [
      "Campo Pequeno",
      "Avenidas Novas",
      -9.14535,
      38.74225,
      "sagres praça de touros",
    ],
    ["Centro Cultural de Belém", "Belém", -9.2071, 38.69595, "ccb"],
    [
      "Aula Magna",
      "Cidade Universitária",
      -9.15848,
      38.75257,
      "universidade de lisboa",
    ],
    ["Capitólio", "Parque Mayer", -9.146665, 38.718846, "teatro"],
    [
      "FIL",
      "Parque das Nações",
      -9.0924,
      38.7725,
      "feira internacional de lisboa web summit",
    ],
  ],
  [
    [
      "Super Bock Arena",
      "Jardins do Palácio de Cristal",
      -8.625888,
      41.146798,
      "pavilhão rosa mota",
    ],
    ["Estádio do Dragão", "Antas", -8.5844, 41.1611, "fc porto fcp"],
    ["Casa da Música", "Boavista", -8.6307, 41.1588, "casa da musica"],
    [
      "Coliseu Porto Ageas",
      "Rua de Passos Manuel",
      -8.604543,
      41.146588,
      "coliseu do porto",
    ],
    [
      "Primavera Sound · Parque da Cidade",
      "Castelo do Queijo",
      -8.686,
      41.16885,
      "primavera sound nos festival",
    ],
    [
      "Alfândega do Porto",
      "Miragaia",
      -8.62167,
      41.14309,
      "centro de congressos",
    ],
    ["Hard Club", "Mercado Ferreira Borges", -8.6148, 41.1418, "praça infante"],
    ["Estádio do Bessa", "Boavista", -8.6427, 41.16245, "boavista fc"],
    [
      "Teatro Nacional São João",
      "Praça da Batalha",
      -8.607536,
      41.14456,
      "tnsj",
    ],
    [
      "Exponor",
      "Leça da Palmeira",
      -8.69167,
      41.19816,
      "feira internacional do porto matosinhos",
    ],
  ],
];
// Match against the current regional grid so an index rebuild cannot move a venue.
export function venueOrigin([venue, area, lon, lat], cells) {
  let nearest = Infinity,
    c = null;
  for (let i = 0; i < cells.length; i++) {
    const [x, y] = cells[i],
      d = Math.hypot(
        (x - lon) * 111320 * Math.cos((lat * Math.PI) / 180),
        (y - lat) * 111200,
      );
    if (d < nearest) {
      nearest = d;
      c = i;
    }
  }
  if (nearest > 210) return null;
  return { venue, area, c, gap: Math.ceil(nearest), lon, lat };
}
