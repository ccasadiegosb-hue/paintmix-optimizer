/**
 * Color Mixing Algorithm for PaintMix Optimizer
 * 
 * Uses projected gradient descent with simplex projection
 * to find the optimal combination of base colors that matches a target color.
 */

export interface BaseColorInfo {
  id: string;
  name: string;
  hex: string;
  red: number;
  green: number;
  blue: number;
  density: number;
}

export interface MixResult {
  items: {
    baseColorId: string;
    baseColorName: string;
    baseColorHex: string;
    proportion: number;
    grams: number;
    percentage: number;
    density: number;
  }[];
  totalGrams: number;
  totalVolumeMl: number;
  achievedR: number;
  achievedG: number;
  achievedB: number;
  achievedHex: string;
  colorDifference: number; // Euclidean distance in RGB space
  matchPercentage: number; // How close the match is (0-100%)
}

/**
 * Project a vector onto the probability simplex (x >= 0, sum(x) = 1)
 * Using the algorithm from Duchi et al., 2008
 */
function projectOntoSimplex(v: number[]): number[] {
  const n = v.length;
  const u = [...v].sort((a, b) => b - a);
  let cumsum = 0;
  let rho = 0;
  
  for (let j = 0; j < n; j++) {
    cumsum += u[j];
    const threshold = (cumsum - 1) / (j + 1);
    if (u[j] - threshold > 0) {
      rho = j;
    }
  }
  
  cumsum = 0;
  for (let j = 0; j <= rho; j++) {
    cumsum += u[j];
  }
  const theta = (cumsum - 1) / (rho + 1);
  
  return v.map(xi => Math.max(0, xi - theta));
}

/**
 * Normalize RGB values to [0, 1] range
 */
function normalizeRGB(r: number, g: number, b: number): [number, number, number] {
  return [r / 255, g / 255, b / 255];
}

/**
 * Calculate Euclidean distance between two RGB colors
 */
function colorDistance(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}

/**
 * Convert RGB to hex string
 */
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => {
    const clamped = Math.round(Math.max(0, Math.min(255, n)));
    return clamped.toString(16).padStart(2, '0');
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Calculate the mixed color given proportions and base colors
 */
function getMixedColor(proportions: number[], baseColors: BaseColorInfo[]): { r: number; g: number; b: number } {
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < proportions.length; i++) {
    r += proportions[i] * baseColors[i].red;
    g += proportions[i] * baseColors[i].green;
    b += proportions[i] * baseColors[i].blue;
  }
  return { r, g, b };
}

/**
 * Main color mixing optimization function
 * Uses projected gradient descent to find optimal proportions
 */
export function calculateOptimalMix(
  targetR: number,
  targetG: number,
  targetB: number,
  volumeMl: number,
  weightG: number,
  safetyMargin: number,
  baseColors: BaseColorInfo[]
): MixResult {
  if (baseColors.length === 0) {
    throw new Error('No hay colores base disponibles');
  }

  // Normalize target and base colors to [0, 1] range for better numerical stability
  const [tR, tG, tB] = normalizeRGB(targetR, targetG, targetB);
  const normalizedBase = baseColors.map(c => {
    const [r, g, b] = normalizeRGB(c.red, c.green, c.blue);
    return { r, g, b };
  });

  const n = baseColors.length;
  
  // Initialize with equal proportions
  let x = new Array(n).fill(1 / n);
  
  // Projected gradient descent parameters
  const maxIterations = 15000;
  const initialStepSize = 0.01;
  let stepSize = initialStepSize;
  let bestX = [...x];
  let bestLoss = Infinity;

  for (let iter = 0; iter < maxIterations; iter++) {
    // Compute gradient: grad_i = -sum_j(A_ji * (target_j - sum_k(A_jk * x_k)))
    // where A is the matrix of base colors (3 x n)
    const mixed = { r: 0, g: 0, b: 0 };
    for (let i = 0; i < n; i++) {
      mixed.r += x[i] * normalizedBase[i].r;
      mixed.g += x[i] * normalizedBase[i].g;
      mixed.b += x[i] * normalizedBase[i].b;
    }

    const diffR = mixed.r - tR;
    const diffG = mixed.g - tG;
    const diffB = mixed.b - tB;

    const loss = diffR * diffR + diffG * diffG + diffB * diffB;
    
    if (loss < bestLoss) {
      bestLoss = loss;
      bestX = [...x];
    }

    // Gradient of ||A*x - target||^2 w.r.t. x is 2 * A^T * (A*x - target)
    const gradient = new Array(n);
    for (let i = 0; i < n; i++) {
      gradient[i] = 2 * (
        normalizedBase[i].r * diffR +
        normalizedBase[i].g * diffG +
        normalizedBase[i].b * diffB
      );
    }

    // Adaptive step size with decay
    stepSize = initialStepSize / (1 + iter * 0.0005);

    // Gradient descent step
    const newX = new Array(n);
    for (let i = 0; i < n; i++) {
      newX[i] = x[i] - stepSize * gradient[i];
    }

    // Project onto simplex
    x = projectOntoSimplex(newX);

    // Early convergence check
    if (loss < 1e-12) break;
  }

  x = bestX;

  // Remove base colors with very small proportions (< 0.5%) and re-optimize
  const significantIndices: number[] = [];
  for (let i = 0; i < n; i++) {
    if (x[i] >= 0.005) {
      significantIndices.push(i);
    }
  }

  if (significantIndices.length > 0 && significantIndices.length < n) {
    // Re-optimize with only significant colors
    const reducedBaseColors = significantIndices.map(i => baseColors[i]);
    const reducedResult = calculateOptimalMix(
      targetR, targetG, targetB, volumeMl, weightG, safetyMargin, reducedBaseColors
    );
    return reducedResult;
  }

  // Normalize proportions (ensure they sum to exactly 1)
  const totalProportion = x.reduce((sum, xi) => sum + xi, 0);
  if (totalProportion > 0) {
    x = x.map(xi => xi / totalProportion);
  }

  // Calculate the achieved color
  const achieved = getMixedColor(x, baseColors);
  const achievedClamped = {
    r: Math.round(Math.max(0, Math.min(255, achieved.r))),
    g: Math.round(Math.max(0, Math.min(255, achieved.g))),
    b: Math.round(Math.max(0, Math.min(255, achieved.b))),
  };

  // Calculate color difference
  const diff = colorDistance(targetR, targetG, targetB, achievedClamped.r, achievedClamped.g, achievedClamped.b);
  const maxDiff = Math.sqrt(255 ** 2 * 3); // Maximum possible distance
  const matchPercentage = Math.max(0, Math.min(100, (1 - diff / maxDiff) * 100));

  // Convert proportions to grams
  const items = x.map((proportion, i) => {
    const baseColor = baseColors[i];
    const rawGrams = proportion * weightG;
    const finalGrams = rawGrams * (1 + safetyMargin);
    const volumeFromGrams = finalGrams / baseColor.density;
    
    return {
      baseColorId: baseColor.id,
      baseColorName: baseColor.name,
      baseColorHex: baseColor.hex,
      proportion,
      grams: Math.round(finalGrams * 10) / 10,
      percentage: Math.round(proportion * 1000) / 10,
      density: baseColor.density,
      volumeMl: volumeFromGrams,
    };
  });

  const totalGrams = items.reduce((sum, item) => sum + item.grams, 0);
  const totalVolumeMl = items.reduce((sum, item) => sum + item.volumeMl, 0);

  return {
    items,
    totalGrams: Math.round(totalGrams * 10) / 10,
    totalVolumeMl: Math.round(totalVolumeMl * 10) / 10,
    achievedR: achievedClamped.r,
    achievedG: achievedClamped.g,
    achievedB: achievedClamped.b,
    achievedHex: rgbToHex(achievedClamped.r, achievedClamped.g, achievedClamped.b),
    colorDifference: Math.round(diff * 100) / 100,
    matchPercentage: Math.round(matchPercentage * 10) / 10,
  };
}
