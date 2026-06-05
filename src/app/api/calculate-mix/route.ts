import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { calculateOptimalMix, type BaseColorInfo } from '@/lib/color-mixer';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { targetR, targetG, targetB, volumeMl, weightG, safetyMargin } = body;

    // Validate inputs
    if (
      typeof targetR !== 'number' || typeof targetG !== 'number' || typeof targetB !== 'number' ||
      typeof volumeMl !== 'number' || typeof weightG !== 'number'
    ) {
      return NextResponse.json(
        { error: 'Parámetros inválidos' },
        { status: 400 }
      );
    }

    if (targetR < 0 || targetR > 255 || targetG < 0 || targetG > 255 || targetB < 0 || targetB > 255) {
      return NextResponse.json(
        { error: 'Los valores RGB deben estar entre 0 y 255' },
        { status: 400 }
      );
    }

    if (volumeMl <= 0 || weightG <= 0) {
      return NextResponse.json(
        { error: 'El volumen y el peso deben ser mayores que cero' },
        { status: 400 }
      );
    }

    const margin = typeof safetyMargin === 'number' ? safetyMargin : 0.05;

    // Get active base colors
    const baseColors = await db.baseColor.findMany({
      where: { isActive: true },
    });

    if (baseColors.length === 0) {
      return NextResponse.json(
        { error: 'No hay colores base disponibles. Por favor, agregue colores base primero.' },
        { status: 400 }
      );
    }

    // Convert to BaseColorInfo format
    const baseColorInfos: BaseColorInfo[] = baseColors.map(bc => ({
      id: bc.id,
      name: bc.name,
      hex: bc.hex,
      red: bc.red,
      green: bc.green,
      blue: bc.blue,
      density: bc.density,
    }));

    // Calculate the optimal mix
    const mixResult = calculateOptimalMix(
      targetR, targetG, targetB,
      volumeMl, weightG, margin,
      baseColorInfos
    );

    // Build the target hex
    const toHex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
    const targetHex = `#${toHex(targetR)}${toHex(targetG)}${toHex(targetB)}`;

    // Save the recipe to the database
    const recipe = await db.mixRecipe.create({
      data: {
        targetHex,
        targetR,
        targetG,
        targetB,
        volumeMl,
        weightG,
        safetyMargin: margin,
        items: {
          create: mixResult.items.map(item => ({
            baseColorId: item.baseColorId,
            grams: item.grams,
            percentage: item.percentage,
          })),
        },
      },
      include: {
        items: {
          include: {
            baseColor: true,
          },
        },
      },
    });

    return NextResponse.json({
      recipeId: recipe.id,
      items: mixResult.items.map(item => ({
        baseColorName: item.baseColorName,
        baseColorHex: item.baseColorHex,
        grams: item.grams,
        percentage: item.percentage,
      })),
      totalGrams: mixResult.totalGrams,
      totalVolumeMl: mixResult.totalVolumeMl,
      targetHex,
      achievedHex: mixResult.achievedHex,
      achievedR: mixResult.achievedR,
      achievedG: mixResult.achievedG,
      achievedB: mixResult.achievedB,
      colorDifference: mixResult.colorDifference,
      matchPercentage: mixResult.matchPercentage,
    });
  } catch (error) {
    console.error('Error calculating mix:', error);
    return NextResponse.json(
      { error: 'Error al calcular la mezcla. Por favor, inténtelo de nuevo.' },
      { status: 500 }
    );
  }
}
