import { NextRequest, NextResponse } from 'next/server';
import ZAI from 'z-ai-web-dev-sdk';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const imageFile = formData.get('image') as File | null;

    if (!imageFile) {
      return NextResponse.json(
        { error: 'No se proporcionó ninguna imagen' },
        { status: 400 }
      );
    }

    // Convert image to base64
    const bytes = await imageFile.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const base64Image = buffer.toString('base64');
    const mimeType = imageFile.type || 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64Image}`;

    // Use VLM to analyze the image
    const zai = await ZAI.create();
    const response = await zai.chat.completions.createVision({
      model: 'gpt-4o',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: 'Analiza esta imagen e identifica el color de pintura dominante. Responde ÚNICAMENTE con un JSON válido con este formato exacto, sin texto adicional: {"hex": "#RRGGBB", "r": 0, "g": 0, "b": 0, "colorName": "nombre descriptivo en español", "description": "breve descripción del color en español"}. Los valores r, g, b deben ser números enteros entre 0 y 255. El hex debe ser un código de color hexadecimal válido.',
            },
            {
              type: 'image_url',
              image_url: {
                url: dataUrl,
              },
            },
          ],
        },
      ],
    });

    // Extract the response text
    const responseText = response.choices?.[0]?.message?.content || '';
    
    // Try to parse JSON from the response
    let colorData;
    try {
      // Try to find JSON in the response (might have markdown code blocks)
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        colorData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error('No JSON found in response');
      }
    } catch {
      // Fallback: try parsing the whole response
      colorData = JSON.parse(responseText);
    }

    // Validate the parsed data
    const hex = String(colorData.hex || '#808080').trim();
    const r = Math.max(0, Math.min(255, parseInt(String(colorData.r || 128), 10) || 128));
    const g = Math.max(0, Math.min(255, parseInt(String(colorData.g || 128), 10) || 128));
    const b = Math.max(0, Math.min(255, parseInt(String(colorData.b || 128), 10) || 128));
    const colorName = String(colorData.colorName || 'Color detectado');
    const description = String(colorData.description || 'Color identificado por IA');

    return NextResponse.json({
      hex,
      r,
      g,
      b,
      colorName,
      description,
    });
  } catch (error) {
    console.error('Error analyzing color:', error);
    return NextResponse.json(
      { error: 'Error al analizar la imagen. Por favor, inténtelo de nuevo.' },
      { status: 500 }
    );
  }
}
