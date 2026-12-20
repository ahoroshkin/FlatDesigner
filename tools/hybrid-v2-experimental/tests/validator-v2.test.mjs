import test from 'node:test';
import assert from 'node:assert/strict';
import { adaptLegacyItem, validateLayoutV2 } from '../src/index.mjs';

const RECT_ROOM = {
  rooms: [{ id: 'R1', points: [[0, 0], [4000, 0], [4000, 3500], [0, 3500]] }],
  portals: [],
  entryPoints: [[3500, 3200]],
};

test('Shared groupId alone NEVER waives a real physical collision', () => {
  const sofa = adaptLegacyItem({ id: 's1', type: 'sofa', room: 'R1', groupId: 'g_fake', x: 1500, y: 1500, ang: 0 });
  const ward = adaptLegacyItem({ id: 'w1', type: 'wardrobe', room: 'R1', groupId: 'g_fake', x: 1500, y: 1500, ang: 0 });
  const res = validateLayoutV2(RECT_ROOM, [sofa, ward], { resMm: 35 });
  assert.ok(res.summary.geometricViolations >= 1, 'Solid collision must be flagged even with identical groupId');
});

test('Anti-tunneling: thin 8mm partition spanning room blocks virtual person from passing through', () => {
  const wallScreen = adaptLegacyItem({
    id: 'scr1', type: 'shscr', room: 'R1', x: 2000, y: 1750, w: 3500, d: 8, h: 2000, mount: 0, ang: 90,
  });
  const wardBehind = adaptLegacyItem({ id: 'w1', type: 'sliding', room: 'R1', x: 1000, y: 350, ang: 0 });
  const res = validateLayoutV2(RECT_ROOM, [wallScreen, wardBehind], { resMm: 40 });
  assert.equal(res.summary.blockedApproaches, 1, 'Virtual person must NOT tunnel through 8mm floor-to-ceiling glass');
});

test('Strict opening threshold: hinged wardrobe facing wall is rejected (98% rule)', () => {
  // Wardrobe at y=350 with ang=180 faces -Y (straight into wall y=0)
  const wardFacingWall = adaptLegacyItem({ id: 'w1', type: 'wardrobe', room: 'R1', x: 1500, y: 320, ang: 180 });
  const res = validateLayoutV2(RECT_ROOM, [wardFacingWall], { resMm: 35 });
  assert.equal(res.summary.blockedApproaches, 1);

  // Turning 180° (ang=0) faces +Y into the room -> passes cleanly
  const wardFacingRoom = adaptLegacyItem({ id: 'w1', type: 'wardrobe', room: 'R1', x: 1500, y: 320, ang: 0 });
  const resOk = validateLayoutV2(RECT_ROOM, [wardFacingRoom], { resMm: 35 });
  assert.equal(resOk.summary.blockedApproaches, 0);
});

test('Constructive intersections (stacked dryer/washer, rim bathscr, chair under table, built-in dish) pass with explicit basis', () => {
  const items = [
    adaptLegacyItem({ id: 'w1', type: 'wash', room: 'R1', x: 500, y: 350, h: 850, mount: 0, ang: 0 }),
    adaptLegacyItem({ id: 'd1', type: 'dryer', room: 'R1', x: 500, y: 350, h: 850, mount: 860, ang: 0 }),
    adaptLegacyItem({ id: 'b1', type: 'bath', room: 'R1', x: 2500, y: 370, w: 1700, d: 700, h: 600, mount: 0, ang: 0 }),
    adaptLegacyItem({ id: 'bs1', type: 'bathscr', room: 'R1', x: 2100, y: 710, w: 800, d: 8, h: 1400, mount: 600, ang: 0 }),
    adaptLegacyItem({ id: 't1', type: 'dtable', room: 'R1', x: 1600, y: 2000, w: 1200, d: 800, h: 750, mount: 0, ang: 0 }),
    adaptLegacyItem({ id: 'c1', type: 'chair', room: 'R1', x: 1600, y: 1550, w: 450, d: 450, h: 850, mount: 0, ang: 0 }),
  ];
  const res = validateLayoutV2(RECT_ROOM, items, { resMm: 35 });
  assert.equal(res.summary.geometricViolations, 0);
  assert.equal(res.summary.blockedApproaches, 0);
  const bases = new Set(res.categories.constructivelyAllowed.map((c) => c.basis));
  assert.ok(bases.has('Z_SEPARATED'));
  assert.ok(bases.has('RIM_MOUNTED_FIXTURE'));
  assert.ok(bases.has('SEAT_TUCKED_UNDER_SURFACE'));
});

test('Bath screen needs actual rim support; penetration and unsupported positions are distinct', () => {
  const bath = adaptLegacyItem({id:'b', type:'bath', room:'R1', x:2500, y:370, w:1700, d:700, h:600, mount:0});
  const screen = (y, mount) => adaptLegacyItem({id:'s', type:'bathscr', room:'R1',
    x:2500, y, w:800, d:8, h:1400, mount});
  const penetrating = validateLayoutV2(RECT_ROOM, [bath,screen(710,580)], {resMm:35});
  assert.ok(penetrating.categories.permanentPhysicalObstacles.some(i=>i.code==='SOLID_COLLISION_25D'));
  const unsupported = validateLayoutV2(RECT_ROOM, [bath,screen(500,600)], {resMm:35});
  assert.ok(unsupported.categories.unknownConditions.some(i=>i.code==='UNVERIFIED_RIM_SUPPORT'));
  assert.ok(!unsupported.categories.constructivelyAllowed.some(i=>i.basis==='RIM_MOUNTED_FIXTURE'));
});
