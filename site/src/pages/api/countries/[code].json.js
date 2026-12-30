import { countries } from '../../../lib/data.js';
import { countryJson } from '../../../lib/exports.js';

export const getStaticPaths = () =>
  countries.map((country) => ({ params: { code: country.code.toLowerCase() }, props: { country } }));

export const GET = ({ props }) =>
  new Response(countryJson(props.country), { headers: { 'Content-Type': 'application/json' } });
