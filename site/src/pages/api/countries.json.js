import { countriesJson } from '../../lib/exports.js';

export const GET = () => new Response(countriesJson(), { headers: { 'Content-Type': 'application/json' } });
