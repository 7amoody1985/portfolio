import { packShapes } from './shapes.js';

onmessage = ({ data }) => {
  const out = packShapes(data);
  postMessage(out, [out.seed.buffer, ...out.shapes.flatMap((s) => [s.pos.buffer, s.nor.buffer])]);
};
