import { readFileSync } from 'node:fs';
import { countries, flagFile } from '../../lib/data.js';

export const getStaticPaths = () => countries.map(({ code }) => ({ params: { code } }));

export function GET({ params }) {
  return new Response(readFileSync(flagFile(params.code)), { headers: { 'Content-Type': 'image/svg+xml' } });
}
