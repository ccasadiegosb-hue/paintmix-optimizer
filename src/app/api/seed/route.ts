import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

const defaultBaseColors = [
  { name: 'Blanco Titanio', hex: '#FFFFFF', red: 255, green: 255, blue: 255, density: 1.2 },
  { name: 'Negro Carbón', hex: '#000000', red: 0, green: 0, blue: 0, density: 1.1 },
  { name: 'Amarillo Cadmio', hex: '#FFB300', red: 255, green: 179, blue: 0, density: 1.3 },
  { name: 'Rojo Óxido', hex: '#B22222', red: 178, green: 34, blue: 34, density: 1.4 },
  { name: 'Azul Ultramarino', hex: '#120A8F', red: 18, green: 10, blue: 143, density: 1.2 },
  { name: 'Ocre Amarillo', hex: '#CC9900', red: 204, green: 153, blue: 0, density: 1.3 },
  { name: 'Verde Óxido', hex: '#38761D', red: 56, green: 118, blue: 29, density: 1.3 },
  { name: 'Siena Natural', hex: '#A0522D', red: 160, green: 82, blue: 45, density: 1.3 },
  { name: 'Naranja Cadmio', hex: '#FF6800', red: 255, green: 104, blue: 0, density: 1.3 },
  { name: 'Violeta Mineral', hex: '#800080', red: 128, green: 0, blue: 128, density: 1.2 },
];

export async function POST() {
  try {
    const results = [];

    for (const color of defaultBaseColors) {
      // Check if the color already exists
      const existing = await db.baseColor.findFirst({
        where: { name: color.name },
      });

      if (existing) {
        // Update if needed
        const updated = await db.baseColor.update({
          where: { id: existing.id },
          data: {
            hex: color.hex,
            red: color.red,
            green: color.green,
            blue: color.blue,
            density: color.density,
            isActive: true,
          },
        });
        results.push({ action: 'updated', color: updated.name });
      } else {
        const created = await db.baseColor.create({
          data: color,
        });
        results.push({ action: 'created', color: created.name });
      }
    }

    return NextResponse.json({
      message: 'Base de datos poblada exitosamente',
      results,
    });
  } catch (error) {
    console.error('Error seeding database:', error);
    return NextResponse.json(
      { error: 'Error al poblar la base de datos' },
      { status: 500 }
    );
  }
}

export async function GET() {
  return POST();
}
