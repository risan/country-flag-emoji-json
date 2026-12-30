import { listArchives } from '../../lib/archives.js';

export const getStaticPaths = () =>
  listArchives().map(({ name, bytes }) => ({ params: { archive: name }, props: { bytes } }));

export const GET = ({ props }) => new Response(props.bytes, { headers: { 'Content-Type': 'application/zip' } });
