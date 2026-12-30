// Leaders, capitals and UN membership from Wikidata (CC0).
import { check, fetchJson, isMain, readFlags, readJsonIfPresent, saveSource, sourceUrl, today } from './common.mjs';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UNITED_NATIONS = 'Q1065';
// The kingdom has no code of its own: Wikidata keeps "DK" on Denmark, and the UN seat on the kingdom.
export const ALIASES = { Q756617: 'DK' };
export const OFFICES = { headOfState: 'P35', headOfGovernment: 'P6' };
export const MAX_LEADER_CHANGES = 15;

// Every item that has a country code now.
const ITEMS_QUERY = `SELECT ?code ?item ?country ?links WHERE {
  ?item p:P297 ?statement . ?statement ps:P297 ?code ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?statement pq:P582 ?end }
  ?item wikibase:sitelinks ?links .
  OPTIONAL { ?item wdt:P17 ?country }
}`;

const statementsQuery = (items) => `SELECT ?item ?property ?statement ?rank ?value ?start ?precision ?end ?coordinates
  ?valueEn ?valueId ?valueMul ?valueTitle ?roleEn ?roleId (COUNT(?reference) AS ?references) WHERE {
  VALUES ?item { ${items.map((item) => `wd:${item}`).join(' ')} }
  VALUES (?property ?claim ?main) {
    ("headOfState" p:P35 ps:P35) ("headOfGovernment" p:P6 ps:P6) ("capital" p:P36 ps:P36) ("member" p:P463 ps:P463)
  }
  ?item ?claim ?statement . ?statement ?main ?value ; wikibase:rank ?rank .
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER(?property != "member" || ?value = wd:${UNITED_NATIONS})
  OPTIONAL { ?statement pqv:P580 [ wikibase:timeValue ?start ; wikibase:timePrecision ?precision ] }
  OPTIONAL { ?statement pq:P582 ?end }
  OPTIONAL { ?statement prov:wasDerivedFrom ?reference }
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
}
GROUP BY ?item ?property ?statement ?rank ?value ?start ?precision ?end ?coordinates ?valueEn ?valueId ?valueMul
  ?valueTitle ?roleEn ?roleId`;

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

const words = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .match(/[a-z]+/g) ?? [];

// A label is easy to vandalise. The name in all languages or the title of the Wikipedia article then still has the
// real name of the person, and the two have no word in common.
function hasTrustedName(statement) {
  const own = words(names(statement, 'value').en);
  const others = [value(statement, 'valueMul'), value(statement, 'valueTitle')]
    .map((name) => words(name ?? ''))
    .filter((other) => other.length);
  const trusted = !others.length || others.some((other) => other.some((word) => own.includes(word)));

  if (!trusted) {
    console.warn(`Wikidata: ${entity(value(statement, 'value'))} is left out, its English name looks wrong`);
  }

  return trusted;
}

// Anyone can edit Wikidata, so a holder of an office needs more than a claim: it is the current statement, it says since
// when, and it names a source.
export function currentHolders(statements, date = today()) {
  const holders = bestRank(statements)
    .filter(
      (statement) =>
        !statement.end &&
        statement.start &&
        value(statement, 'start').slice(0, 10) <= date &&
        Number(value(statement, 'references')) > 0 &&
        names(statement, 'value').en &&
        hasTrustedName(statement),
    )
    .map((statement) => ({
      id: entity(value(statement, 'value')),
      name: names(statement, 'value'),
      since: since(statement),
    }));

  return [...new Map(holders.map((holder) => [holder.id, holder])).values()].sort((a, b) => a.id.localeCompare(b.id));
}

const point = (text) => {
  const [, lon, lat] = text?.match(/^Point\((\S+) (\S+)\)$/) ?? [];

  return lat === undefined ? { lat: null, lon: null } : { lat: Number(lat), lon: Number(lon) };
};

// Every current capital with what it is the capital for, such as the parliament.
export function currentCapitals(statements) {
  const capitals = new Map();
  // The query gives a row for each set of coordinates, in no fixed order, and the first one wins.
  const ordered = statements.toSorted((a, b) =>
    (value(a, 'coordinates') ?? '').localeCompare(value(b, 'coordinates') ?? ''),
  );

  for (const statement of ordered) {
    if (statement.end || !names(statement, 'value').en) {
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

export function buildRecords(items, bindings, date = today()) {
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

  return Object.fromEntries(
    Object.keys(items)
      .sort()
      .map((code) => [
        code,
        {
          member: of(code, 'member').some((statement) => !statement.end),
          partOf: items[code].partOf,
          headOfState: currentHolders(of(code, 'headOfState'), date),
          headOfGovernment: currentHolders(of(code, 'headOfGovernment'), date),
          capitals: currentCapitals(of(code, 'capital')),
        },
      ]),
  );
}

// The offices whose holders differ between two runs, and those that have fewer holders than before.
export function leaderDiff(before, after) {
  const changed = [];
  const lost = [];

  for (const code of new Set([...Object.keys(before), ...Object.keys(after)])) {
    for (const office of Object.keys(OFFICES)) {
      const ids = (records) => (records[code]?.[office] ?? []).map((holder) => holder.id);
      const [old, now] = [ids(before), ids(after)];

      if (old.join() !== now.join()) {
        changed.push(`${code} ${office}`);

        if (now.length < old.length) {
          lost.push(`${code} ${office}`);
        }
      }
    }
  }

  return { changed, lost };
}

// Wrong edits and broken answers look like many changes at once. A real loss is rare, and a person can accept it by
// deleting data/sources/wikidata.json before the next run.
export function checkLeaderDiff(before, after) {
  const { changed, lost } = leaderDiff(before, after);

  check(lost.length === 0, `Wikidata: would lose a leader: ${lost.join(', ')}. The old file stays.`);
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

  check(entries.length >= 250, `Wikidata: ${entries.length} countries`);
  check(members >= 190 && members <= 197, `Wikidata: ${members} UN members`);
  check(withCapital >= 230, `Wikidata: only ${withCapital} countries have a capital`);
  check(withState >= 30, `Wikidata: only ${withState} countries have a head of state`);
}

async function ask(query) {
  const answer = await fetchJson(ENDPOINT, {
    body: new URLSearchParams({ query }),
    headers: { Accept: 'application/sparql-results+json' },
  });

  return answer.results.bindings;
}

async function main() {
  const flags = await readFlags();
  const items = pickItems(
    await ask(ITEMS_QUERY),
    flags.map((flag) => flag.code),
  );
  const statements = await ask(
    statementsQuery([...Object.values(items).map(({ item }) => item), ...Object.keys(ALIASES)]),
  );
  const records = buildRecords(items, statements);
  const old = await readJsonIfPresent(sourceUrl('wikidata'));

  validate(records);

  if (old) {
    checkLeaderDiff(old.records, records);
  }

  await saveSource('wikidata', records);
}

if (isMain(import.meta.url)) {
  await main();
}
