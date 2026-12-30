import { populationCsv } from '../../lib/exports.js';

export const GET = () => new Response(populationCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
