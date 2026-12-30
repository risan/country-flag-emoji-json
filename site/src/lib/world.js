// The maps, drawn at build time: the page gets finished SVG paths, so it loads no shape file and no map code.
import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoCircle, geoDistance, geoEqualEarth, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { filter, filterWeight, presimplify, quantile, simplify, sphericalTriangleArea } from 'topojson-simplify';
import topology from 'world-atlas/countries-50m.json' with { type: 'json' };

// Natural Earth gives these no country number. The sources of the numbers count two of them in another country.
const UNNUMBERED = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };

// Natural Earth draws these with the country that governs them, but each has its own flag, data and page. The box is
// where the middle of a piece lies: west, south, east, north.
const FAR_PARTS = [
  ['France', 'GF', -55, 2, -51, 6],
  ['France', 'GP', -62, 15.7, -60.9, 16.6],
  ['France', 'MQ', -61.3, 14.3, -60.7, 15],
  ['France', 'RE', 55, -22, 56, -20],
  ['France', 'YT', 44.9, -13.2, 45.4, -12.5],
  // Svalbard, and then Jan Mayen.
  ['Norway', 'SJ', 10, 73, 35, 81],
  ['Norway', 'SJ', -10, 70, -7, 72],
  ['Netherlands', 'BQ', -70, 11, -62, 18],
  ['Indian Ocean Ter.', 'CX', 105, -11, 106, -10],
  ['Indian Ocean Ter.', 'CC', 96, -13, 98, -11],
];

export const MAP_SIZE = [960, 468];
export const LOCATOR_SIZE = [320, 220];
// Below this many square pixels of the world map a country needs a dot to be found.
const TINY_AREA = 12;
const DEGREES = 180 / Math.PI;
const NEAR_DEGREES = 30;
// The smallest region that a small map shows, from its middle to its edge.
const MIN_DEGREES = 8;

const polygons = ({ geometry }) =>
  geometry.type === 'Polygon'
    ? [geometry]
    : geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }));

const codeOfPart = (name, [lon, lat]) =>
  FAR_PARTS.find(
    ([owner, , west, south, east, north]) => owner === name && lon > west && lon < east && lat > south && lat < north,
  )?.[1] ?? '';

// One shape for each code that a shape of Natural Earth has in it.
function separate(shape) {
  const { name } = shape.properties;

  if (!FAR_PARTS.some(([owner]) => owner === name)) {
    return [shape];
  }

  const parts = Map.groupBy(polygons(shape), (polygon) => codeOfPart(name, geoCentroid(polygon)));

  return [...parts].map(([code, pieces]) => ({
    ...shape,
    id: code ? undefined : shape.id,
    properties: { name, code },
    geometry: { type: 'MultiPolygon', coordinates: pieces.map((piece) => piece.coordinates) },
  }));
}

const shapesIn = (shapes) =>
  feature(shapes, shapes.objects.countries)
    .features.filter((shape) => shape.geometry)
    .flatMap(separate);
export const features = shapesIn(topology);
const weighted = presimplify(topology, sphericalTriangleArea);

// The share of the points to keep. The world map stays sharp when zoomed in, the small maps need far less.
const simplified = (share) => simplify(weighted, quantile(weighted, share));

const detailed = shapesIn(simplified(0.35));
// Without the rings that are too small for a map of this size.
const coarse = shapesIn(filter(simplified(0.08), filterWeight(weighted, quantile(weighted, 0.08))));

export const codeOfShape = (shape, countries) =>
  shape.properties.code ||
  (UNNUMBERED[shape.properties.name] ?? countries.find((country) => country.numeric === shape.id)?.code ?? null);

const shapesOf = (list, code, countries) => list.filter((shape) => codeOfShape(shape, countries) === code);

const largestPolygon = (shapes) =>
  shapes.flatMap(polygons).reduce((largest, polygon) => (geoArea(polygon) > geoArea(largest) ? polygon : largest));

// The part to aim at: the largest piece and the larger ones near it. All of France or the USA has its middle in an
// ocean, and a small island far away would push the country out of the middle.
function mainland(shapes) {
  const largest = largestPolygon(shapes);
  const center = geoCentroid(largest);
  const near = shapes
    .flatMap(polygons)
    .filter(
      (polygon) =>
        geoArea(polygon) >= geoArea(largest) / 50 && geoDistance(center, geoCentroid(polygon)) * DEGREES < NEAR_DEGREES,
    );

  return { type: 'MultiPolygon', coordinates: near.map((polygon) => polygon.coordinates) };
}

const capitalPoint = (country) => {
  const capital = country.capitals.find((candidate) => candidate.lat !== null);

  return capital ? [capital.lon, capital.lat] : null;
};

const collection = (shapes) => ({ type: 'FeatureCollection', features: shapes });
const round = (value) => Math.round(value * 10) / 10;

// The paths of the world map in an equal-area projection, and a dot for each country that is too small to see.
export function worldMap(countries) {
  const projection = geoEqualEarth().fitExtent(
    [
      [1, 1],
      [MAP_SIZE[0] - 1, MAP_SIZE[1] - 1],
    ],
    { type: 'Sphere' },
  );
  const path = geoPath(projection).digits(1);
  const paths = detailed.map((shape) => ({ code: codeOfShape(shape, countries), d: path(shape) ?? '' }));
  const dots = [];

  for (const country of countries) {
    const shapes = shapesOf(features, country.code, countries);
    const isTiny = shapes.length > 0 && path.area(collection(shapes)) < TINY_AREA;
    const point = isTiny ? geoCentroid(largestPolygon(shapes)) : shapes.length ? null : capitalPoint(country);

    if (point) {
      const [x, y] = projection(point).map(round);

      dots.push({ code: country.code, x, y });
    }
  }

  return { sphere: path({ type: 'Sphere' }), paths, dots };
}

const locators = new Map();

// The region around a country: its neighbours in grey, and the country itself. Null when no source knows where it is.
export function locatorMap(country, countries) {
  if (!locators.has(country.code)) {
    locators.set(country.code, drawLocator(country, countries));
  }

  return locators.get(country.code);
}

function drawLocator(country, countries) {
  const own = shapesOf(features, country.code, countries);
  const near = own.length ? mainland(own) : null;
  const center = near ? geoCentroid(near) : capitalPoint(country);

  if (!center) {
    return null;
  }

  const [width, height] = LOCATOR_SIZE;
  const projection = geoAzimuthalEqualArea().rotate([-center[0], -center[1]]);
  const around = (degrees) => geoCircle().center(center).radius(degrees)();
  const frame = [
    [0, 0],
    [width, height],
  ];

  // A country without a shape has nothing to fit, so it shows with a wide region around it.
  projection.fitExtent(frame, around(near ? MIN_DEGREES : 20));

  if (near) {
    const closest = projection.scale();

    // The country takes the middle of the frame, but a small one does not fill it: its neighbours say where it is.
    projection.fitExtent(
      [
        [width * 0.2, height * 0.2],
        [width * 0.8, height * 0.8],
      ],
      near,
    );

    if (projection.scale() > closest) {
      projection.fitExtent(frame, around(MIN_DEGREES));
    }
  }

  projection.clipExtent([
    [0, 0],
    [width, height],
  ]);

  const path = geoPath(projection).digits(1);
  // A large country is drawn so small that the full detail only makes the page heavy.
  const isLarge = own.length > 0 && geoArea(largestPolygon(own)) > geoArea(around(MIN_DEGREES));
  const drawn = isLarge ? shapesOf(detailed, country.code, countries) : own;
  const ownPath = drawn.map((shape) => path(shape) ?? '').join('');
  const isSmall = own.length === 0 || path.area(collection(own)) < 40;
  const [x, y] = projection(center).map(round);

  return {
    around: coarse
      .filter((shape) => codeOfShape(shape, countries) !== country.code)
      .map((shape) => path(shape) ?? '')
      .join(''),
    own: ownPath,
    ring: isSmall ? { x, y } : null,
  };
}
