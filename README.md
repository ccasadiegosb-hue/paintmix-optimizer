# 🎨 PaintMix Optimizer

**Optimizador de Mezcla de Pinturas** — Aplicativo web que minimiza el desperdicio al mezclar pinturas de colores personalizados.

## 🎯 Problema que resuelve

Cuando vendes pinturas en colores naturales, no hay desperdicio. Pero cuando un cliente pide un color específico y tienes que mezclar, se genera desperdicio por no calcular correctamente las cantidades. **PaintMix Optimizer** resuelve esto dándote la fórmula exacta con gramajes precisos.

## ✨ Características

- **📷 Análisis con IA**: Sube una foto del color deseado y la IA detecta automáticamente el color dominante
- **🎯 Fórmula optimizada**: Algoritmo de descenso de gradiente proyectado que calcula las proporciones exactas
- **⚖️ Gramajes precisos**: Te dice exactamente cuántos gramos de cada color base necesitas
- **🛡️ Margen de seguridad**: Ajustable (0-15%) para compensar pérdidas en el proceso
- **📋 Historial de mezclas**: Guarda y consulta recetas anteriores para repetir pedidos
- **🎨 Gestión de colores base**: Agrega, edita o desactiva los colores base de tu inventario
- **📱 Responsive**: Funciona en celular, tablet y computador

## 🚀 Flujo de trabajo

1. **Color** → Sube una foto del color que el cliente quiere → La IA analiza el color → Ajusta manualmente si es necesario
2. **Parámetros** → Ingresa volumen (ml) y peso (g) a preparar → Ajusta margen de seguridad
3. **Fórmula** → Obtén los gramajes exactos de cada color base → Guarda la receta

## 🛠️ Tecnologías

- **Frontend**: Next.js 16, TypeScript, Tailwind CSS 4, shadcn/ui
- **Backend**: Next.js API Routes, Prisma ORM, SQLite
- **IA**: z-ai-web-dev-sdk (VLM para análisis de imágenes)
- **Algoritmo**: Descenso de gradiente proyectado con proyección sobre símplex (Duchi et al., 2008)

## 📦 Instalación

```bash
# Clonar el repositorio
git clone https://github.com/TU_USUARIO/paintmix-optimizer.git
cd paintmix-optimizer

# Instalar dependencias
bun install

# Configurar base de datos
bun run db:push

# Poblar colores base (primera vez)
curl -X POST http://localhost:3000/api/seed

# Iniciar el servidor
bun run dev
```

## 🎨 Colores base incluidos

| Color | Hex | Densidad (g/ml) |
|-------|-----|-----------------|
| Blanco Titanio | #FFFFFF | 1.2 |
| Negro Carbón | #000000 | 1.1 |
| Amarillo Cadmio | #FFB300 | 1.3 |
| Rojo Óxido | #B22222 | 1.4 |
| Azul Ultramarino | #120A8F | 1.2 |
| Ocre Amarillo | #CC9900 | 1.3 |
| Verde Óxido | #38761D | 1.3 |
| Siena Natural | #A0522D | 1.3 |
| Naranja Cadmio | #FF6800 | 1.3 |
| Violeta Mineral | #800080 | 1.2 |

## 📄 Licencia

MIT
