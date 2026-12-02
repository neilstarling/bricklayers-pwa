/*
 * BrickMate UK - calculator test cases
 *
 * This file is injected into the headless-Chrome harness by test_calc.py.
 * Each `t(name, fn)` records the result of a boolean expression.
 */

// --- Exports exist -------------------------------------------------------
t('exports calculateQuote', () => typeof C.calculateQuote === 'function');
t('exports calculateGauge', () => typeof C.calculateGauge === 'function');
t('exports calculateArch', () => typeof C.calculateArch === 'function');
t('exports estimateLabourDays', () => typeof C.estimateLabourDays === 'function');
t('exports calculateQuotePrice', () => typeof C.calculateQuotePrice === 'function');
t('exports calculateWallArea', () => typeof C.calculateWallArea === 'function');
t('exports getBrickCount', () => typeof C.getBrickCount === 'function');
t('exports getBlockCount', () => typeof C.getBlockCount === 'function');
t('exports roundUp', () => typeof C.roundUp === 'function');

// --- Constants -----------------------------------------------------------
t('UK_BRICK is 215x102.5x65', () =>
  C.UK_BRICK.length === 215 && C.UK_BRICK.height === 102.5 && C.UK_BRICK.width === 65);
t('mortar joint is 10mm', () => C.UK_BRICK.mortarJoint === 10);
t('HALF_BRICK rate is 60', () => C.BRICK_RATES.HALF_BRICK === 60);
t('ONE_BRICK rate is 120', () => C.BRICK_RATES.ONE_BRICK === 120);
t('CAVITY_INNER_BLOCKS is 10', () => C.BRICK_RATES.CAVITY_INNER_BLOCKS === 10);
t('cement bag is 25kg', () => C.CEMENT_BAG_KG === 25);
t('sand bag is 850kg', () => C.SAND_BAG_KG === 850);
t('cement density is 1440', () => C.CEMENT_DENSITY_KG_PER_M3 === 1440);
t('sand density is 1700', () => C.SAND_DENSITY_KG_PER_M3 === 1700);
t('bricks per pack is 450', () => C.BRICKS_PER_PACK === 450);
t('DPC roll is 400m', () => C.DPC_ROLL_LENGTH_M === 400);
t('bricks per day is 400', () => C.BRICKS_PER_DAY === 400);
t('minutes per m2 is 120', () => C.MINUTES_PER_M2 === 120);
t('hours per day is 8', () => C.HOURS_PER_DAY === 8);

// --- Mortar mixes --------------------------------------------------------
t('three mortar mixes', () => Object.keys(C.MORTAR_MIXES).length === 3);
t('mixes are 4:1, 3:1, 5:1', () =>
  !!C.MORTAR_MIXES['4:1'] && !!C.MORTAR_MIXES['3:1'] && !!C.MORTAR_MIXES['5:1']);
t('4:1 cement fraction is 0.25', () => C.MORTAR_MIXES['4:1'].cement === 0.25);
t('3:1 is richer than 4:1', () =>
  C.MORTAR_MIXES['3:1'].cement > C.MORTAR_MIXES['4:1'].cement);
t('5:1 is leaner than 4:1', () =>
  C.MORTAR_MIXES['5:1'].cement < C.MORTAR_MIXES['4:1'].cement);
t('all mixes have sand 1.0', () =>
  Object.values(C.MORTAR_MIXES).every(m => m.sand === 1.0));

// --- Wall area -----------------------------------------------------------
t('wall area subtracts openings', () =>
  C.calculateWallArea(10, 2.1, 1) === 20);
t('wall area never negative', () =>
  C.calculateWallArea(10, 2.1, 100) === 0);
t('wall area default openings 0', () =>
  C.calculateWallArea(10, 2.1) === 21);

// --- roundUp -------------------------------------------------------------
t('roundUp rounds 10.1 to 11', () => C.roundUp(10.1) === 11);
t('roundUp keeps 10 as 10', () => C.roundUp(10) === 10);
t('roundUp handles float noise', () => C.roundUp(0.1 + 0.2) === 1);
t('roundUp of 0 is 0', () => C.roundUp(0) === 0);

// --- Brick and block counts ---------------------------------------------
t('half brick is 60 per m2', () =>
  C.getBrickCount(10, 'half-brick') === 600);
t('one brick is 120 per m2', () =>
  C.getBrickCount(10, 'one-brick') === 1200);
t('cavity uses 60 bricks per m2', () =>
  C.getBrickCount(10, 'cavity') === 600);
t('cavity uses 10 blocks per m2', () =>
  C.getBlockCount(10, 'cavity') === 100);
t('half brick has no blocks', () =>
  C.getBlockCount(10, 'half-brick') === 0);
t('one brick has no blocks', () =>
  C.getBlockCount(10, 'one-brick') === 0);

// --- Worked example: 10m x 2.1m half brick at 4:1 ------------------------
const Q = C.calculateQuote({
  lengthM: 10, heightM: 2.1, openingsM2: 0,
  wastagePct: 7.5, mortarMix: '4:1', preset: 'half-brick'
});
t('quote net area is 21 m2', () => Q.netAreaM2 === 21);
t('quote bricks is 1355', () => Q.bricks === 1355);
t('quote packs is 4', () => Q.packs === 4);
t('quote mortar is 1.89 m3', () => Math.abs(Q.mortarVolumeM3 - 1.89) < 0.01);
t('mortar volume retains precision for quote display', () => {
  const preciseQuote = C.calculateQuote({ lengthM: 1.111, heightM: 1, wastagePct: 0 });
  return Math.abs(preciseQuote.mortarVolumeM3 - 0.09999) < 1e-12;
});
t('quote cement is 22 bags', () => Q.cementBags === 22);
t('quote cement is 544 kg', () => Q.cementKg === 544);
t('quote sand is 4 jumbo bags', () => Q.sandJumboBags === 4);
t('quote sand is 2570 kg', () => Q.sandKg === 2570);
t('quote dpc is 42 m', () => Q.dpcRollLength === 42);
t('quote dpc is 1 roll', () => Q.dpcRolls === 1);
t('quote has no ties for half brick', () => Q.wallTies === 0);
t('quote has no blocks for half brick', () => Q.blocks === 0);

// --- Wastage -------------------------------------------------------------
const Q0 = C.calculateQuote({ lengthM: 10, heightM: 2.1, wastagePct: 0 });
t('zero wastage gives 1260 bricks', () => Q0.bricks === 1260);

// --- Presets -------------------------------------------------------------
const QC = C.calculateQuote({ lengthM: 10, heightM: 2.1, preset: 'cavity' });
t('cavity has inner leaf blocks', () => QC.blocks > 0);
t('cavity has wall ties', () => QC.wallTies === 53);
t('cavity has no DPC change', () => QC.dpcRollLength === 42);
const QB = C.calculateQuote({ lengthM: 10, heightM: 2.1, preset: 'one-brick' });
t('one brick has double the bricks', () => QB.bricks === 2709);
t('one brick has no blocks', () => QB.blocks === 0);
t('one brick has no ties', () => QB.wallTies === 0);

// --- Mortar mixes change output -----------------------------------------
const Q3 = C.calculateQuote({ lengthM: 10, heightM: 2.1, mortarMix: '3:1' });
const Q5 = C.calculateQuote({ lengthM: 10, heightM: 2.1, mortarMix: '5:1' });
t('3:1 uses more cement than 4:1', () => Q3.cementKg > Q.cementKg);
t('5:1 uses less cement than 4:1', () => Q5.cementKg < Q.cementKg);
t('mortar volume is mix independent', () =>
  Q3.mortarVolumeM3 === Q.mortarVolumeM3 && Q5.mortarVolumeM3 === Q.mortarVolumeM3);
t('unknown mix falls back to 4:1', () =>
  C.calculateQuote({ lengthM: 10, heightM: 2.1, mortarMix: '9:9' }).cementKg === Q.cementKg);

// --- Edge cases ----------------------------------------------------------
t('zero length gives zero area', () =>
  C.calculateQuote({ lengthM: 0, heightM: 2.1 }).netAreaM2 === 0);
t('zero height gives zero area', () =>
  C.calculateQuote({ lengthM: 10, heightM: 0 }).netAreaM2 === 0);
t('negative length clamps to zero', () =>
  C.calculateQuote({ lengthM: -5, heightM: 2.1 }).netAreaM2 === 0);
t('huge wall does not overflow', () =>
  C.calculateQuote({ lengthM: 1000, heightM: 100 }).bricks > 0);

// --- Labour --------------------------------------------------------------
t('perM2 labour matches formula', () =>
  C.estimateLabourDays({ areaM2: 21, labourMode: 'perM2' }) === 5.3);
t('per1000 labour divides by 400', () =>
  C.estimateLabourDays({ bricks: 800, labourMode: 'per1000' }) === 2);
t('perDay labour rounds up', () =>
  C.estimateLabourDays({ bricks: 401, labourMode: 'perDay' }) === 2);
t('labour never below half a day', () =>
  C.estimateLabourDays({ areaM2: 0, labourMode: 'perM2' }) === 0.5);
t('labour defaults to perM2', () =>
  C.estimateLabourDays({ areaM2: 21 }) === 5.3);
t('productivity mode uses brick rate and workday length', () =>
  C.estimateLabourDays({
    bricks: 1260,
    blocks: 0,
    labourMode: 'productivity',
    brickProductivityRate: 240,
    brickProductivityUnit: 'unitsPerWorkday',
    blockProductivityRate: 100,
    blockProductivityUnit: 'unitsPerWorkday',
    hoursPerDay: 8,
  }) === 5.3);
t('productivity mode combines time-per-1000 bricks and blocks-per-hour', () =>
  C.estimateLabourDays({
    bricks: 1000,
    blocks: 50,
    labourMode: 'productivity',
    brickProductivityRate: 2,
    brickProductivityUnit: 'hoursPer1000',
    blockProductivityRate: 10,
    blockProductivityUnit: 'unitsPerHour',
    hoursPerDay: 8,
  }) === 0.9);
t('productivity mode accepts workdays per 1000 units', () =>
  C.estimateLabourDays({
    bricks: 500,
    blocks: 0,
    labourMode: 'productivity',
    brickProductivityRate: 1.5,
    brickProductivityUnit: 'workdaysPer1000',
    blockProductivityRate: 100,
    blockProductivityUnit: 'unitsPerWorkday',
    hoursPerDay: 10,
  }) === 0.8);
const cavityLabourQuote = C.calculateQuote({
  lengthM: 10, heightM: 2.1, preset: 'cavity', wastagePct: 7.5,
});
t('cavity quote retains net blocks for labour estimates', () =>
  cavityLabourQuote.netBlocks === 210);
t('cavity productivity estimate includes brick and block work', () =>
  C.estimateLabourDays({
    bricks: cavityLabourQuote.netBricks,
    blocks: cavityLabourQuote.netBlocks,
    labourMode: 'productivity',
    brickProductivityRate: 20,
    brickProductivityUnit: 'hoursPer1000',
    blockProductivityRate: 10,
    blockProductivityUnit: 'unitsPerHour',
    hoursPerDay: 8,
  }) === 5.8);

// --- Gauge ---------------------------------------------------------------
const G = C.calculateGauge({ targetHeightMm: 2250 });
t('gauge gives 30 courses for 2250mm', () => G.totalCourses === 30);
t('gauge joint is 10.0mm', () => G.adjustedJointMm === 10);
t('gauge achieves target exactly', () => G.actualTotalHeightMm === 2250);
t('gauge nominal course is 75mm', () => G.courseHeightMm === 75);
t('gauge joint within tolerance', () => G.jointWithinTolerance === true);
t('gauge course list length matches', () => G.courses.length === 30);
t('gauge course 1 height is 75', () => G.courses[0].topHeightMm === 75);
t('gauge last course reaches target', () =>
  G.courses[29].topHeightMm === 2250);
t('gauge courses are numbered from 1', () => G.courses[0].number === 1);
t('gauge courses start unmarked', () => G.courses[0].marked === false);

// --- Gauge sweep: every height must hit its target exactly ---------------
t('gauge sweep hits target for 101 heights', () => {
  for (let h = 500; h <= 1500; h += 10) {
    const g = C.calculateGauge({ targetHeightMm: h });
    if (Math.abs(g.actualTotalHeightMm - h) > 0.11) return false;
    if (g.courses.length !== g.totalCourses) return false;
  }
  return true;
});

// --- Gauge edge cases ----------------------------------------------------
t('gauge of 1000mm gives 13 courses', () =>
  C.calculateGauge({ targetHeightMm: 1000 }).totalCourses === 13);
t('gauge of 1000mm joint is 11.9', () =>
  C.calculateGauge({ targetHeightMm: 1000 }).adjustedJointMm === 11.9);
t('gauge rejects impossible height', () =>
  C.calculateGauge({ targetHeightMm: 30 }).adjustedJointMm <= 0);
t('gauge always has at least one course', () =>
  C.calculateGauge({ targetHeightMm: 50 }).totalCourses >= 1);
t('gauge respects custom brick height', () =>
  C.calculateGauge({ targetHeightMm: 2250, brickHeightMm: 75 }).totalCourses === 26);

// --- Arch ----------------------------------------------------------------
const A = C.calculateArch({ spanMm: 1000, riseMm: 250 });
t('arch returns a radius', () => A.radiusMm > 0);
t('arch outer arc is longer than inner', () => A.outerArcMm > A.innerArcMm);
t('arch has at least 3 voussoirs', () => A.voussoirs >= 3);
t('arch honours joint thickness', () =>
  C.calculateArch({ spanMm: 1000, riseMm: 250, jointThicknessMm: 20 })
    .innerArcMm < A.innerArcMm);

const Q10 = C.calculateQuote({ lengthM: 10, heightM: 2.1, wastagePct: 10 });
t('10% wastage gives 1386 bricks', () => Q10.bricks === 1386);
t('wastage does not change mortar', () =>
  Q0.mortarVolumeM3 === Q.mortarVolumeM3);
t('wastage does not change net bricks', () =>
  Q0.netBricks === 1260);

// --- Quote pricing -------------------------------------------------------
const PRICES = C.calculateQuotePrice(Q, 5.3, {
  brickCost: 0.50, brickSell: 0.85,
  blockCost: 1.25, blockSell: 2.00,
  cementBagCost: 5.50, cementBagSell: 8.50,
  sandBagCost: 35.00, sandBagSell: 55.00,
  tieCost: 0.15, tieSell: 0.35,
  dpcRollCost: 45.00, dpcRollSell: 65.00,
  labourDayCost: 180.00, labourDaySell: 260.00,
  vatPercent: 20,
});
t('quote pricing includes bricks', () => PRICES.materialCost > 0 && PRICES.materialSell > 0);
t('quote pricing includes labour', () => PRICES.labourCost === 954 && PRICES.labourSell === 1378);
t('quote pricing VAT is 20 percent', () =>
  Math.abs(PRICES.vat - PRICES.netSell * 0.20) < 0.001);
t('quote gross sell includes VAT', () =>
  Math.abs(PRICES.grossSell - (PRICES.netSell + PRICES.vat)) < 0.001);

// --- Openings ------------------------------------------------------------
const QO = C.calculateQuote({ lengthM: 10, heightM: 2.1, openingsM2: 2 });
t('openings reduce net area to 19', () => QO.netAreaM2 === 19);
t('openings reduce brick count', () => QO.bricks < Q.bricks);
t('openings reduce mortar', () => QO.mortarVolumeM3 < Q.mortarVolumeM3);
