import { countriesCsv } from '../../lib/exports.js';

export const GET = () => new Response(countriesCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8' } });
