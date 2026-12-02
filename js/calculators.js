/**
 * BrickMate UK - Pure Calculation Functions
 * All UK brickwork maths and geometry calculations.
 * Constants are defined here for easy adjustment.
 */

/**
 * UK Standard Brick Dimensions (mm)
 * - Standard UK brick: 215mm x 102.5mm x 65mm
 * - Mortar joint: 10mm standard
 * - Resulting bed joint course height: 65 + 10 = 75mm
 */
const UK_BRICK = {
  length: 215,
  height: 102.5,
  width: 65, // course height (vertical) in mm
  mortarJoint: 10, // bed joint thickness
};

/**
 * Concrete block dimensions (mm)
 * - Standard block: 440mm x 215mm x 100mm
 */
const UK_BLOCK = {
  length: 440,
  height: 215,
  width: 100,
};

/**
 * Bricks per square metre thresholds (per standard mortar joint)
 * - Half-brick (single skin): 60 bricks/m2
 * - One-brick (double skin / solid): 120 bricks/m2
 * - Cavity wall: 60 outer bricks/m2 + 10 inner blocks/m2 + ties
 */
const BRICK_RATES = {
  HALF_BRICK: 60,
  ONE_BRICK: 120,
  CAVITY_INNER_BLOCKS: 10,
};

/**
 * Mortar mix ratios (volume parts: cement : sand)
 * - 4:1 general / facing
 * - 3:1 severe exposure / below DPC
 * - 5:1 internal
 */
const MORTAR_MIXES = {
  '4:1': { cement: 0.25, sand: 1.0, label: 'General / Facing' },
  '3:1': { cement: 0.333, sand: 1.0, label: 'Severe Exposure / Below DPC' },
  '5:1': { cement: 0.167, sand: 1.0, label: 'Internal' },
};

/** Building sand jumbo bag size (kg) */
const SAND_BAG_KG = 850;
/** Building sand density for tonne conversion (kg/m3) */
const SAND_DENSITY_KG_PER_M3 = 1700;
/** Cement bag size (kg) */
const CEMENT_BAG_KG = 25;
/** Wall ties per m2 (UK standard) */
const WALL_TIES_PER_M2 = 2.5;
/** DPC roll coverage (m2 per metre of roll) */
const DPC_ROLL_COVERAGE_M2_PER_M = 1.0;
/** Standard DPC roll length (m) */
const DPC_ROLL_LENGTH_M = 400;
/** Cement density (kg/m3) - used to convert mortar volume to cement mass */
const CEMENT_DENSITY_KG_PER_M3 = 1440;
/** Bricks per merchant pack (nominal) */
const BRICKS_PER_PACK = 450;
/** Labour output - bricks laid by one bricklayer per day */
const BRICKS_PER_DAY = 400;
/** Labour output - minutes of work per m2 of brickwork */
const MINUTES_PER_M2 = 120;
/** Working hours per day */
const HOURS_PER_DAY = 8;

/**
 * Round up to the next integer (ceiling).
 */
function roundUp(value) {
  return Math.ceil(value - 1e-9);
}

/**
 * Calculate wall area in m2 (length x height, minus openings).
 */
function calculateWallArea(lengthM, heightM, openingsM2 = 0) {
  const area = lengthM * heightM - openingsM2;
  return Math.max(0, area);
}

/**
 * Get facing brick count for a wall area.
 * A cavity wall still needs a full facing leaf of bricks (60/m2),
 * the inner leaf is blockwork and is counted separately.
 */
function getBrickCount(wallAreaM2, preset = 'half-brick') {
  let bricksPerM2;
  if (preset === 'one-brick') {
    bricksPerM2 = BRICK_RATES.ONE_BRICK;
  } else {
    bricksPerM2 = BRICK_RATES.HALF_BRICK;
  }
  return roundUp(wallAreaM2 * bricksPerM2);
}

/**
 * Get inner leaf block count for a wall area.
 * Only cavity construction uses blockwork internally.
 */
function getBlockCount(wallAreaM2, preset = 'half-brick') {
  if (preset !== 'cavity') return 0;
  return roundUp(wallAreaM2 * BRICK_RATES.CAVITY_INNER_BLOCKS);
}

/**
 * Calculate materials for a quote.
 * Returns itemised list of bricks, packs, sand, cement, ties, DPC.
 */
function calculateQuote({ lengthM, heightM, openingsM2 = 0, wastagePct = 7.5, mortarMix = '4:1', preset = 'half-brick' }) {
  const wallArea = calculateWallArea(lengthM, heightM, openingsM2);
  const bricksPerM2 = preset === 'one-brick' ? BRICK_RATES.ONE_BRICK : BRICK_RATES.HALF_BRICK;

  // Bricks and blocks before wastage
  const netBricks = getBrickCount(wallArea, preset);
  const netBlocks = getBlockCount(wallArea, preset);

  // Apply wastage to both brick and block counts
  const wastageFactor = 1 + (wastagePct / 100);
  const bricks = roundUp(netBricks * wastageFactor);
  const blocks = roundUp(netBlocks * wastageFactor);
  const packs = Math.ceil(bricks / BRICKS_PER_PACK);

  // Mortar: ~0.0015m3 per brick (75mm course incl. joint), scaled by brick density
  const mortarVolumeM3 = wallArea * bricksPerM2 * 0.0015;
  const mortarRatio = MORTAR_MIXES[mortarMix] || MORTAR_MIXES['4:1'];

  // Split mortar volume into cement and sand volumes by ratio parts
  const totalParts = mortarRatio.cement + mortarRatio.sand;
  const cementVolumeM3 = (mortarVolumeM3 * mortarRatio.cement) / totalParts;
  const sandVolumeM3 = (mortarVolumeM3 * mortarRatio.sand) / totalParts;

  // Convert volumes to masses, then into bag counts
  const cementKg = cementVolumeM3 * CEMENT_DENSITY_KG_PER_M3;
  const cementBags = Math.ceil(cementKg / CEMENT_BAG_KG);
  const sandKg = sandVolumeM3 * SAND_DENSITY_KG_PER_M3;
  const sandJumboBags = Math.ceil(sandKg / SAND_BAG_KG);

  // Wall ties - only cavity walls need them
  const wallTies = preset === 'cavity'
    ? roundUp(wallArea * WALL_TIES_PER_M2)
    : 0;

  // DPC - metres of roll needed, then rolls required
  const dpcRollLength = Math.ceil(wallArea * 2.0);
  const dpcRolls = Math.ceil(dpcRollLength / DPC_ROLL_LENGTH_M);

  return {
    wallArea,
    netAreaM2: wallArea,
    bricksPerM2,
    bricks,
    netBricks,
    blocks,
    netBlocks,
    packs,
    mortarMix,
    mortarVolumeM3,
    cementBags,
    cementKg: Math.round(cementKg),
    sandJumboBags,
    sandKg: Math.round(sandKg),
    wallTies,
    dpcRollLength,
    dpcRolls,
    wastagePct,
    preset,
  };
}

/**
 * Gauge / story-pole calculation.
 *
 * A story pole is marked in courses, where each course = one brick plus its
 * bed joint. For a target height H with brick height b and nominal joint j:
 *   - number of courses N = ceil(H / (b + j))
 *   - to hit H exactly, the bed joint is adjusted to (H - N*b) / N
 *
 * Example: 2250mm wall, 65mm brick, 10mm joint -> 30 courses at a 10.0mm joint.
 */
function calculateGauge({ targetHeightMm, brickHeightMm = UK_BRICK.width, jointThicknessMm = UK_BRICK.mortarJoint }) {
  const courseHeightMm = brickHeightMm + jointThicknessMm;
  const nominalCourses = targetHeightMm / courseHeightMm;

  // Several course counts can hit the target height exactly - each with a
  // different bed joint. Try the plausible candidates and keep the one whose
  // joint sits closest to the nominal thickness.
  const candidates = new Set();
  for (let n = Math.max(1, Math.floor(nominalCourses) - 1); n <= Math.ceil(nominalCourses) + 1; n++) {
    candidates.add(n);
  }

  let totalCourses = Math.max(1, Math.ceil(nominalCourses));
  let adjustedJointMm = targetHeightMm / totalCourses - brickHeightMm;
  let bestDelta = Math.abs(adjustedJointMm - jointThicknessMm);

  for (const n of candidates) {
    const joint = targetHeightMm / n - brickHeightMm;
    if (joint <= 0) continue; // brick alone is already taller than the target
    const delta = Math.abs(joint - jointThicknessMm);
    if (delta < bestDelta) {
      bestDelta = delta;
      totalCourses = n;
      adjustedJointMm = joint;
    }
  }

  // Actual height achieved once the adjusted joint is used
  const actualTotalHeightMm = totalCourses * (brickHeightMm + adjustedJointMm);

  // UK tolerance for bed joints is normally 10mm +/- 2mm (8-13mm acceptable)
  const idealMin = 8;
  const idealMax = 13;
  const jointWithinTolerance = adjustedJointMm >= idealMin && adjustedJointMm <= idealMax;

  // Course-by-course breakdown for marking the story pole
  const courses = [];
  let topHeightMm = 0;
  for (let i = 0; i < totalCourses; i++) {
    topHeightMm += brickHeightMm + adjustedJointMm;
    courses.push({
      number: i + 1,
      heightMm: Math.round((brickHeightMm + adjustedJointMm) * 10) / 10,
      topHeightMm: Math.round(topHeightMm * 10) / 10,
      adjustedJointMm: Math.round(adjustedJointMm * 10) / 10,
      marked: false,
      tag: null,
    });
  }

  return {
    courseHeightMm,
    totalCourses,
    targetHeightMm,
    actualTotalHeightMm: Math.round(actualTotalHeightMm * 10) / 10,
    heightDiffMm: Math.round((actualTotalHeightMm - targetHeightMm) * 10) / 10,
    adjustedJointMm: Math.round(adjustedJointMm * 10) / 10,
    jointWithinTolerance,
    courses,
  };
}

/**
 * Arch calculator (crown/flat-ish or segmental brick arch).
 * Inputs: span (mm), rise (mm), joint thickness (mm).
 * Returns arch radius, arc lengths, voussoirs count.
 */
function calculateArch({ spanMm, riseMm, jointThicknessMm = 10 }) {
  const r = (spanMm * spanMm) / (8 * riseMm); // semicircle approx for span > 2*rise
  const theta = Math.PI; // radians for semicircle
  const arcLength = Math.PI * r;
  const outerArc = arcLength;
  const innerArc = Math.PI * (r - jointThicknessMm);
  const voussoirs = Math.ceil((innerArc - 10) / (spanMm - 10)) + 1; // approximate per voussoir

  return {
    radiusMm: Math.round(r * 10) / 10,
    outerArcMm: Math.round(outerArc * 10) / 10,
    innerArcMm: Math.round(innerArc * 10) / 10,
    voussoirs: Math.max(3, voussoirs),
    jointThicknessMm,
  };
}

/**
 * Estimate days on site.
 * labourMode: 'productivity' (configurable brick/block rates), 'per1000',
 * 'perM2', or 'perDay'.
 */
function estimateLabourDays({
  bricks = 0,
  blocks = 0,
  areaM2 = 0,
  labourMode = 'perM2',
  labourRatePer1000 = BRICKS_PER_DAY,
  labourRatePerM2 = MINUTES_PER_M2,
  dayRate = HOURS_PER_DAY,
  brickProductivityRate = 240,
  brickProductivityUnit = 'unitsPerWorkday',
  blockProductivityRate = 100,
  blockProductivityUnit = 'unitsPerWorkday',
  hoursPerDay = HOURS_PER_DAY,
}) {
  let days;
  if (labourMode === 'productivity') {
    if (!Number.isFinite(hoursPerDay) || hoursPerDay <= 0) {
      throw new RangeError('hoursPerDay must be greater than zero');
    }

    const hoursFor = (quantity, rate, unit) => {
      if (!Number.isFinite(rate) || rate <= 0) {
        throw new RangeError('Labour productivity rates must be greater than zero');
      }

      switch (unit) {
        case 'unitsPerHour':
          return quantity / rate;
        case 'unitsPerWorkday':
          return (quantity / rate) * hoursPerDay;
        case 'hoursPer1000':
          return (quantity / 1000) * rate;
        case 'workdaysPer1000':
          return (quantity / 1000) * rate * hoursPerDay;
        default:
          throw new RangeError(`Unsupported labour productivity unit: ${unit}`);
      }
    };

    const totalHours =
      hoursFor(bricks, brickProductivityRate, brickProductivityUnit) +
      hoursFor(blocks, blockProductivityRate, blockProductivityUnit);
    days = totalHours / hoursPerDay;
  } else if (labourMode === 'per1000') {
    // Bricks laid per day
    days = bricks / labourRatePer1000;
  } else if (labourMode === 'perM2') {
    // Minutes of work per m2, converted into 8 hour days
    days = (areaM2 * labourRatePerM2) / 60 / dayRate;
  } else {
    // Fixed day rate - one labourer per day on site
    days = Math.max(1, Math.ceil(bricks / BRICKS_PER_DAY));
  }
  return Math.max(0.5, Math.round(days * 10) / 10);
}

/**
 * Calculate the expected purchase cost and customer selling price for a quote.
 * VAT is calculated on the selling subtotal only.
 */
function calculateQuotePrice(quote, labourDays = 0, rateCard = {}) {
  const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const cost = (key, fallback = 0) => number(rateCard[key], fallback);

  const materialCost =
    number(quote.bricks) * cost('brickCost') +
    number(quote.blocks) * cost('blockCost') +
    number(quote.cementBags) * cost('cementBagCost') +
    number(quote.sandJumboBags) * cost('sandBagCost') +
    number(quote.wallTies) * cost('tieCost') +
    number(quote.dpcRolls) * cost('dpcRollCost');

  const materialSell =
    number(quote.bricks) * cost('brickSell') +
    number(quote.blocks) * cost('blockSell') +
    number(quote.cementBags) * cost('cementBagSell') +
    number(quote.sandJumboBags) * cost('sandBagSell') +
    number(quote.wallTies) * cost('tieSell') +
    number(quote.dpcRolls) * cost('dpcRollSell');

  const labourCost = number(labourDays) * cost('labourDayCost');
  const labourSell = number(labourDays) * cost('labourDaySell');
  const netCost = materialCost + labourCost;
  const netSell = materialSell + labourSell;
  const vat = netSell * (cost('vatPercent') / 100);
  const grossSell = netSell + vat;
  const grossProfit = netSell - netCost;
  const margin = netSell > 0 ? (grossProfit / netSell) * 100 : 0;

  return {
    materialCost, materialSell, labourCost, labourSell,
    netCost, netSell, vat, grossSell, grossProfit, margin,
  };
}

// Expose for ES module consumption / global use
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    UK_BRICK, UK_BLOCK, BRICK_RATES, MORTAR_MIXES, SAND_BAG_KG, SAND_DENSITY_KG_PER_M3, CEMENT_BAG_KG, WALL_TIES_PER_M2, DPC_ROLL_COVERAGE_M2_PER_M,
    DPC_ROLL_LENGTH_M, CEMENT_DENSITY_KG_PER_M3, BRICKS_PER_PACK, BRICKS_PER_DAY, MINUTES_PER_M2, HOURS_PER_DAY,
    roundUp, calculateWallArea, getBrickCount, getBlockCount, calculateQuote, calculateGauge, calculateArch, estimateLabourDays, calculateQuotePrice,
  };
} else {
  window.Calculators = {
    UK_BRICK, UK_BLOCK, BRICK_RATES, MORTAR_MIXES, SAND_BAG_KG, SAND_DENSITY_KG_PER_M3, CEMENT_BAG_KG, WALL_TIES_PER_M2, DPC_ROLL_COVERAGE_M2_PER_M,
    DPC_ROLL_LENGTH_M, CEMENT_DENSITY_KG_PER_M3, BRICKS_PER_PACK, BRICKS_PER_DAY, MINUTES_PER_M2, HOURS_PER_DAY,
    roundUp, calculateWallArea, getBrickCount, getBlockCount, calculateQuote, calculateGauge, calculateArch, estimateLabourDays, calculateQuotePrice,
  };
}