import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, hex, red, green, blue, density, isActive } = body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (hex !== undefined) updateData.hex = hex;
    if (red !== undefined) updateData.red = red;
    if (green !== undefined) updateData.green = green;
    if (blue !== undefined) updateData.blue = blue;
    if (density !== undefined) updateData.density = density;
    if (isActive !== undefined) updateData.isActive = isActive;

    const baseColor = await db.baseColor.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json(baseColor);
  } catch (error) {
    console.error('Error updating base color:', error);
    return NextResponse.json(
      { error: 'Error al actualizar el color base' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Soft delete - deactivate instead of deleting
    const baseColor = await db.baseColor.update({
      where: { id },
      data: { isActive: false },
    });

    return NextResponse.json(baseColor);
  } catch (error) {
    console.error('Error deactivating base color:', error);
    return NextResponse.json(
      { error: 'Error al desactivar el color base' },
      { status: 500 }
    );
  }
}
