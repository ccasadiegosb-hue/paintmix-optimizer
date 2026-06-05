import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const baseColors = await db.baseColor.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json(baseColors);
  } catch (error) {
    console.error('Error fetching base colors:', error);
    return NextResponse.json(
      { error: 'Error al obtener los colores base' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, hex, red, green, blue, density } = body;

    if (!name || !hex || typeof red !== 'number' || typeof green !== 'number' || typeof blue !== 'number' || typeof density !== 'number') {
      return NextResponse.json(
        { error: 'Todos los campos son requeridos' },
        { status: 400 }
      );
    }

    if (red < 0 || red > 255 || green < 0 || green > 255 || blue < 0 || blue > 255) {
      return NextResponse.json(
        { error: 'Los valores RGB deben estar entre 0 y 255' },
        { status: 400 }
      );
    }

    if (density <= 0) {
      return NextResponse.json(
        { error: 'La densidad debe ser mayor que cero' },
        { status: 400 }
      );
    }

    const baseColor = await db.baseColor.create({
      data: {
        name,
        hex,
        red,
        green,
        blue,
        density,
      },
    });

    return NextResponse.json(baseColor, { status: 201 });
  } catch (error) {
    console.error('Error creating base color:', error);
    return NextResponse.json(
      { error: 'Error al crear el color base' },
      { status: 500 }
    );
  }
}
