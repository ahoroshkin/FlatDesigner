const clipping = require('../../vendor/polygon-clipping/polygon-clipping-0.15.7.min.js');
const catalog = require('./catalog-v287.json');
const byType = Object.fromEntries(catalog.map(item => [item.t, item]));

function footprint(item) {
  if (item.shape239?.length >= 3) {
    return transform(item, item.shape239.map(([x, y]) => [(x - 0.5) * item.w, (y - 0.5) * item.d]));
  }
  const w = item.w / 2, d = item.d / 2;
  return transform(item, [[-w, -d], [w, -d], [w, d], [-w, d]]);
}

// Same center and angle convention as furnBox in the editor.
function transform(item, points) {
  const angle = item.ang * Math.PI / 180;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return points.map(([x, y]) => [item.x + x * cos - y * sin, item.y + x * sin + y * cos]);
}

function ringArea(ring) {
  return Math.abs(ring.reduce((sum, [x, y], i) => {
    const [nx, ny] = ring[(i + 1) % ring.length];
    return sum + x * ny - y * nx;
  }, 0)) / 2;
}

function area(multiPolygon) {
  return multiPolygon.reduce((sum, [outer, ...holes]) =>
    sum + ringArea(outer) - holes.reduce((total, hole) => total + ringArea(hole), 0), 0);
}

const snap = ring => ring.map(point => point.map(value => Math.round(value * 1000) / 1000));

function outsideArea(box, contour) {
  return area(clipping.difference([snap(box)], [snap(contour)]));
}

function overlapArea(a, b) {
  return area(clipping.intersection([snap(a)], [snap(b)]));
}

function solid(item) {
  return !byType[item.type]?.deco && !['rug', 'curt', 'tulle', 'rollb', 'blinds'].includes(item.type);
}

// Same chair and worktop allowance as seatUnder242.
function seatUnder(seat, surface) {
  if (!['chair', 'bstool'].includes(seat.type)) return false;
  const console = surface.type === 'console';
  if (!console && !['table', 'desk'].includes(byType[surface.type]?.det)) return false;
  const underside = console ? surface.mount : surface.mount + surface.h - 50;
  return seat.mount + seat.h * (seat.type === 'bstool' ? 1 : 0.5) <= underside + 0.5;
}

function collision(a, b, boxA = footprint(a), boxB = footprint(b)) {
  const height = Math.min(a.mount + a.h, b.mount + b.h) - Math.max(a.mount, b.mount);
  return height > 0.5 && solid(a) && solid(b) && !seatUnder(a, b) &&
    !seatUnder(b, a) && overlapArea(boxA, boxB) > 1;
}

module.exports = {catalog, footprint, outsideArea, overlapArea, collision};
