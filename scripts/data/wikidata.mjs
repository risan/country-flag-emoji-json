// Leaders, capitals and UN membership from Wikidata (CC0).
import { setTimeout } from 'node:timers/promises';
import {
  check,
  checkNothingLost,
  fetchJson,
  isMain,
  readFlags,
  readJsonIfPresent,
  saveSource,
  sourceUrl,
  today,
} from './common.mjs';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UNITED_NATIONS = 'Q1065';
// The kingdom has no code of its own: Wikidata keeps "DK" on Denmark, and the UN seat on the kingdom.
const ALIASES = { Q756617: 'DK' };
const OFFICES = { headOfState: 'P35', headOfGovernment: 'P6' };
const MAX_LEADER_CHANGES = 15;
const MAX_LOST_LEADERS = 10;
// One query for all persons or all offices times out.
const PERSONS_PER_QUERY = 100;
const OFFICES_PER_QUERY = 50;
// Six days and not seven, because a weekly run does not start at the same minute each time.
const WAIT_DAYS = 6;

// Every item that has a country code now.
const ITEMS_QUERY = `SELECT ?code ?item ?country ?links WHERE {
  ?item p:P297 ?statement . ?statement ps:P297 ?code ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?statement pq:P582 ?end }
  ?item wikibase:sitelinks ?links .
  OPTIONAL { ?item wdt:P17 ?country }
}`;

const statementsQuery = (items) => `SELECT ?item ?property ?statement ?rank ?value ?start ?precision ?end ?coordinates
  ?valueEn ?valueId ?valueMul ?valueTitle ?roleEn ?roleId WHERE {
  VALUES ?item { ${items.map((item) => `wd:${item}`).join(' ')} }
  VALUES (?property ?claim ?main) {
    ("headOfState" p:P35 ps:P35) ("headOfGovernment" p:P6 ps:P6) ("capital" p:P36 ps:P36) ("member" p:P463 ps:P463)
  }
  ?item ?claim ?statement . ?statement ?main ?value ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER(?property != "member" || ?value = wd:${UNITED_NATIONS})
  OPTIONAL { ?statement pqv:P580 [ wikibase:timeValue ?start ; wikibase:timePrecision ?precision ] }
  OPTIONAL { ?statement pq:P582 ?end }
  OPTIONAL { ?value wdt:P625 ?coordinates FILTER(?property = "capital") }
  OPTIONAL { ?value rdfs:label ?valueEn FILTER(LANG(?valueEn) = "en") }
  OPTIONAL { ?value rdfs:label ?valueId FILTER(LANG(?valueId) = "id") }
  OPTIONAL { ?value rdfs:label ?valueMul FILTER(LANG(?valueMul) = "mul") }
  OPTIONAL {
    ?article schema:about ?value ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?valueTitle
    FILTER(?property IN ("headOfState", "headOfGovernment"))
  }
  # The role of a capital: "object has role" or "applies to part", such as "executive branch".
  OPTIONAL {
    ?statement pq:P3831|pq:P518 ?role FILTER(?property = "capital")
    ?role rdfs:label ?roleEn FILTER(LANG(?roleEn) = "en")
    OPTIONAL { ?role rdfs:label ?roleId FILTER(LANG(?roleId) = "id") }
  }
}`;

// Which items are the offices of the head of state and of the head of government of each country.
const officesQuery = (items) => `SELECT ?item ?property ?office WHERE {
  VALUES ?item { ${items.map((item) => `wd:${item}`).join(' ')} }
  VALUES (?property ?claim) { ("headOfState" wdt:P1906) ("headOfGovernment" wdt:P1313) }
  ?item ?claim ?office
}`;

// The positions on the entry of each person, and whether that person has died.
const positionsQuery = (persons) => `SELECT ?person ?office ?start ?precision ?end ?death WHERE {
  VALUES ?person { ${persons.map((person) => `wd:${person}`).join(' ')} }
  ?person p:P39 ?held . ?held ps:P39 ?office ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  OPTIONAL { ?held pqv:P580 [ wikibase:timeValue ?start ; wikibase:timePrecision ?precision ] }
  OPTIONAL { ?held pq:P582 ?end }
  OPTIONAL { ?person wdt:P570 ?death }
}`;

// Everybody whose entry has one of the offices with a start date and no end, to see who took an office last.
const holdersQuery = (offices) => `SELECT ?office ?person ?start ?precision ?personEn WHERE {
  VALUES ?office { ${offices.map((office) => `wd:${office}`).join(' ')} }
  ?person p:P39 ?held . ?held ps:P39 ?office ; wikibase:rank ?rank ;
    pqv:P580 [ wikibase:timeValue ?start ; wikibase:timePrecision ?precision ] .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?held pq:P582 ?end }
  OPTIONAL { ?person rdfs:label ?personEn FILTER(LANG(?personEn) = "en") }
}`;

const value = (binding, key) => binding[key]?.value;
const entity = (uri) => uri?.split('/').at(-1);

// The item of each code. When several items have one code, the best known one is the country.
export function pickItems(bindings, codes) {
  const known = new Set(codes);
  const best = new Map();
  const codeOfItem = new Map(Object.entries(ALIASES));

  for (const binding of bindings) {
    const code = value(binding, 'code');
    const item = entity(value(binding, 'item'));
    const links = Number(value(binding, 'links'));

    codeOfItem.set(item, code);

    if (known.has(code) && links > (best.get(code)?.links ?? -1)) {
      best.set(code, { item, links, owners: new Set() });
    }
  }

  for (const binding of bindings) {
    const record = best.get(value(binding, 'code'));

    if (record?.item === entity(value(binding, 'item')) && binding.country) {
      record.owners.add(entity(value(binding, 'country')));
    }
  }

  return Object.fromEntries(
    [...best].map(([code, { item, owners }]) => {
      const others = new Set(
        [...owners].map((owner) => codeOfItem.get(owner)).filter((other) => other && other !== code),
      );

      return [code, { item, partOf: others.size === 1 ? [...others][0] : null }];
    }),
  );
}

const names = (binding, prefix) => {
  const en = value(binding, `${prefix}En`) ?? value(binding, `${prefix}Mul`) ?? null;

  return { en, id: value(binding, `${prefix}Id`) ?? value(binding, `${prefix}Mul`) ?? en };
};

// Wikidata writes a start in a known month or year as its first day.
const since = (binding) => value(binding, 'start').slice(0, { 9: 4, 10: 7 }[value(binding, 'precision')] ?? 10);

// The best rank of Wikidata: the preferred statements, or all normal ones when none is preferred.
function bestRank(statements) {
  const preferred = statements.filter((statement) => value(statement, 'rank').endsWith('PreferredRank'));

  return preferred.length ? preferred : statements;
}

// Anyone can edit the label of a person, so the name is the title of their English Wikipedia article, without the part
// in brackets that tells two people apart. Without an article there is no name.
const articleName = (statement) => value(statement, 'valueTitle')?.replace(/ \([^)]*\)$/, '');

// A date in the future does not count yet.
const isStarted = (statement, date) => !statement.start || value(statement, 'start').slice(0, 10) <= date;

// The statements of one office that are of the best rank and have no end.
const current = (statements) => bestRank(statements).filter((statement) => !statement.end);

// One person in both offices often has a start date on only one of the two entries, and it counts for both.
function withStart(statements, others) {
  return statements.flatMap((statement) => {
    if (statement.start) {
      return [statement];
    }

    return others
      .filter((other) => other.start && value(other, 'value') === value(statement, 'value'))
      .map(({ start, precision }) => ({ ...statement, start, precision }));
  });
}

export function currentHolders(statements, date = today()) {
  const holders = current(statements)
    .filter((statement) => statement.start && isStarted(statement, date) && articleName(statement))
    // A person can have two current statements, such as one for each term. The latest start wins.
    .sort((a, b) => value(a, 'start').localeCompare(value(b, 'start')))
    .map((statement) => ({
      id: entity(value(statement, 'value')),
      name: { en: articleName(statement), id: articleName(statement) },
      since: since(statement),
    }));

  return [...new Map(holders.map((holder) => [holder.id, holder])).values()].sort((a, b) => a.id.localeCompare(b.id));
}

const point = (text) => {
  const [, lon, lat] = text?.match(/^Point\((\S+) (\S+)\)$/) ?? [];

  return lat === undefined ? { lat: null, lon: null } : { lat: Number(lat), lon: Number(lon) };
};

// Every current capital with what it is the capital for, such as the parliament.
export function currentCapitals(statements, date = today()) {
  const capitals = new Map();
  // The query gives a row for each set of coordinates, in no fixed order, and the first one wins.
  const ordered = statements.toSorted((a, b) =>
    (value(a, 'coordinates') ?? '').localeCompare(value(b, 'coordinates') ?? ''),
  );

  for (const statement of ordered) {
    if (statement.end || !isStarted(statement, date) || !names(statement, 'value').en) {
      continue;
    }

    const id = entity(value(statement, 'value'));
    const capital = capitals.get(id) ?? {
      id,
      name: names(statement, 'value'),
      ...point(value(statement, 'coordinates')),
      roles: [],
    };
    const role = statement.roleEn && names(statement, 'role');

    if (role && !capital.roles.some((other) => other.en === role.en)) {
      capital.roles.push(role);
      capital.roles.sort((a, b) => a.en.localeCompare(b.en));
    }

    capitals.set(id, capital);
  }

  return [...capitals.values()].sort((a, b) => a.name.en.localeCompare(b.name.en));
}

// The date of the later one of two, as far as both say it: "2024" is not earlier than "2024-03-01".
function isLater(date, other) {
  const length = Math.min(date.length, other.length);

  return date.slice(0, length) > other.slice(0, length);
}

// Somebody who took the office after this person, and does not hold it together with them.
function newerHolder(statement, own, holders, together, date) {
  const mine = own.filter((position) => position.start).map(since);
  const start = mine.sort().at(-1) ?? since(statement);

  return holders.find(
    (holder) =>
      value(holder, 'person') !== value(statement, 'value') &&
      !together.has(value(holder, 'person')) &&
      isStarted(holder, date) &&
      isLater(since(holder), start),
  );
}

// Anyone can edit Wikidata, so a leader needs two entries that agree: the country names the person, and the person has
// that office as a current position and is alive. Many ended terms have no end date, so a later holder also counts.
export function buildRecords(items, bindings, offices, positions, holders, date = today()) {
  const codeOfItem = new Map([
    ...Object.entries(items).map(([code, { item }]) => [item, code]),
    ...Object.entries(ALIASES),
  ]);
  const statements = Map.groupBy(bindings, (binding) => {
    const code = codeOfItem.get(entity(value(binding, 'item')));
    const property = value(binding, 'property');

    // Of the second item of a country, only its UN seat counts.
    return ALIASES[entity(value(binding, 'item'))] && property !== 'member' ? 'ignored' : `${code} ${property}`;
  });
  const of = (code, property) => statements.get(`${code} ${property}`) ?? [];
  const officesOf = Map.groupBy(
    offices,
    (row) => `${codeOfItem.get(entity(value(row, 'item')))} ${value(row, 'property')}`,
  );
  const openPositions = Map.groupBy(
    positions.filter((row) => !row.end && !row.death && isStarted(row, date)),
    (row) => `${value(row, 'person')} ${value(row, 'office')}`,
  );
  const holdersOf = Map.groupBy(holders, (row) => value(row, 'office'));
  const leaders = (code, office, other) => {
    const ownOffices = (officesOf.get(`${code} ${office}`) ?? []).map((row) => value(row, 'office'));
    const entries = withStart(current(of(code, office)), current(of(code, other)));
    // Two people share an office only when the country names both as current, with a start date that has passed.
    const together = new Set(
      entries
        .filter((statement) => statement.start && isStarted(statement, date))
        .map((statement) => value(statement, 'value')),
    );
    const proven = entries.filter((statement) => {
      const newer = ownOffices.flatMap((id) => {
        const own = openPositions.get(`${value(statement, 'value')} ${id}`);

        return own ? [newerHolder(statement, own, holdersOf.get(id) ?? [], together, date)] : [];
      });

      if (newer.length && newer.every(Boolean)) {
        console.log(
          `Wikidata: ${code} ${office}: ${articleName(statement) ?? names(statement, 'value').en} is left out, ` +
            `${value(newer[0], 'personEn') ?? entity(value(newer[0], 'person'))} took the office on ${since(newer[0])}`,
        );
      }

      return newer.some((holder) => !holder);
    });

    return currentHolders(proven, date);
  };

  return Object.fromEntries(
    Object.keys(items)
      .sort()
      .map((code) => [
        code,
        {
          member: of(code, 'member').some((statement) => !statement.end && isStarted(statement, date)),
          partOf: items[code].partOf,
          headOfState: leaders(code, 'headOfState', 'headOfGovernment'),
          headOfGovernment: leaders(code, 'headOfGovernment', 'headOfState'),
          capitals: currentCapitals(of(code, 'capital'), date),
        },
      ]),
  );
}

// Anyone can edit Wikidata, so a new holder of an office waits for one weekly run: a wrong edit rarely lasts that long.
// A holder who is no longer found goes at once. `pending` has who waits, with the day of the first sight. It stays in
// data/sources/ and is not part of the API.
export function holdNewLeaders(old, records, date = today()) {
  if (!old) {
    return records;
  }

  const days = (from) => (Date.parse(date) - Date.parse(from)) / 86_400_000;
  const isSame = (holder, other) => JSON.stringify(holder) === JSON.stringify(other);

  return Object.fromEntries(
    Object.entries(records).map(([code, country]) => {
      // A country that the old file does not have waits like any other.
      const before = old[code] ?? {};
      const published = { ...country };
      const pending = {};

      for (const office of Object.keys(OFFICES)) {
        const waiting = before.pending?.[office] ?? [];

        published[office] = country[office].flatMap((holder) => {
          const shown = before[office]?.find((other) => other.id === holder.id);
          // JSON leaves out a field that is undefined.
          const earlier = waiting.find((other) => isSame({ ...other, seen: undefined }, holder));

          if (isSame(shown, holder) || (earlier && days(earlier.seen) >= WAIT_DAYS)) {
            return [holder];
          }

          pending[office] = [...(pending[office] ?? []), earlier ?? { ...holder, seen: date }];

          return shown ? [shown] : [];
        });
      }

      return [code, Object.keys(pending).length ? { ...published, pending } : published];
    }),
  );
}

// The offices where this run finds other holders than before, and among them those with fewer holders than published.
function leaderDiff(before, after) {
  const changed = [];
  const lost = [];

  for (const code of new Set([...Object.keys(before), ...Object.keys(after)])) {
    for (const office of Object.keys(OFFICES)) {
      const ids = (holders) => [...new Set(holders.map((holder) => holder.id))].sort().join();
      const published = before[code]?.[office] ?? [];
      const seen = [...published, ...(before[code]?.pending?.[office] ?? [])];
      const now = after[code]?.[office] ?? [];

      // A change that already waits was counted by the run that found it.
      if (![ids(published), ids(seen)].includes(ids(now))) {
        changed.push(`${code} ${office}`);

        if (now.length < published.length) {
          lost.push(`${code} ${office}`);
        }
      }
    }
  }

  return { changed, lost };
}

// Wrong edits and broken answers look like many changes at once. A person can accept a real wave of changes by deleting
// data/sources/wikidata.json before the next run.
export function checkLeaderDiff(before, after) {
  const { changed, lost } = leaderDiff(before, after);

  check(
    lost.length <= MAX_LOST_LEADERS,
    `Wikidata: would lose ${lost.length} leaders: ${lost.join(', ')}. The old file stays.`,
  );
  check(
    changed.length <= MAX_LEADER_CHANGES,
    `Wikidata: would change ${changed.length} leaders: ${changed.join(', ')}. The old file stays.`,
  );
}

export function validate(records) {
  const entries = Object.entries(records);
  const count = (test) => entries.filter(([, country]) => test(country)).length;
  const members = count((country) => country.member);
  const withCapital = count((country) => country.capitals.length > 0);
  const withState = count((country) => country.headOfState.length > 0);
  const withGovernment = count((country) => country.headOfGovernment.length > 0);

  check(entries.length >= 250, `Wikidata: ${entries.length} countries`);
  check(members >= 190 && members <= 197, `Wikidata: ${members} UN members`);
  check(withCapital >= 230, `Wikidata: only ${withCapital} countries have a capital`);
  check(withState >= 140, `Wikidata: only ${withState} countries have a head of state`);
  check(withGovernment >= 110, `Wikidata: only ${withGovernment} countries have a head of government`);
}

// The query service answers with a gateway error or too slowly now and then. A query that runs out of time can also
// stop in the middle of its answer.
export async function withRetry(request, pause = 10_000) {
  try {
    return await request();
  } catch (error) {
    const isPassing =
      error.name === 'TimeoutError' ||
      error.name === 'SyntaxError' ||
      // What fetch reports when the connection itself times out.
      /TIMEDOUT|TIMEOUT/.test(error.cause?.code) ||
      /HTTP 50[0234]$/.test(error.message);

    if (!isPassing) {
      throw error;
    }

    console.warn(`Wikidata: ${error.message}, asking once more`);
    await setTimeout(pause);

    return request();
  }
}

async function ask(query) {
  const answer = await withRetry(() =>
    fetchJson(ENDPOINT, {
      body: new URLSearchParams({ query }),
      headers: { Accept: 'application/sparql-results+json' },
    }),
  );

  return answer.results.bindings;
}

// The items that the current statements name as a head of state or of government.
const namedPersons = (statements) => [
  ...new Set(
    statements
      .filter((statement) => Object.hasOwn(OFFICES, value(statement, 'property')) && !statement.end)
      .map((statement) => entity(value(statement, 'value')))
      // "Unknown value" is not an item and would break the query.
      .filter((id) => /^Q\d+$/.test(id)),
  ),
];

async function main() {
  const flags = await readFlags();
  const items = pickItems(
    await ask(ITEMS_QUERY),
    flags.map((flag) => flag.code),
  );
  const countries = Object.values(items).map(({ item }) => item);
  const statements = await ask(statementsQuery([...countries, ...Object.keys(ALIASES)]));
  const persons = namedPersons(statements);
  const positions = [];

  for (let start = 0; start < persons.length; start += PERSONS_PER_QUERY) {
    positions.push(...(await ask(positionsQuery(persons.slice(start, start + PERSONS_PER_QUERY)))));
  }

  const offices = await ask(officesQuery(countries));
  const officeIds = [...new Set(offices.map((row) => entity(value(row, 'office'))).filter((id) => /^Q\d+$/.test(id)))];
  const holders = [];

  for (let start = 0; start < officeIds.length; start += OFFICES_PER_QUERY) {
    holders.push(...(await ask(holdersQuery(officeIds.slice(start, start + OFFICES_PER_QUERY)))));
  }

  const records = buildRecords(items, statements, offices, positions, holders);
  const old = await readJsonIfPresent(sourceUrl('wikidata'));

  validate(records);

  if (old) {
    checkLeaderDiff(old.records, records);
  }

  // Lost leaders have their own limit above.
  await saveSource('wikidata', holdNewLeaders(old?.records, records), {}, (before) =>
    checkNothingLost('Wikidata', before, records, ['member', 'partOf', 'capitals']),
  );
}

if (isMain(import.meta.url)) {
  await main();
}
