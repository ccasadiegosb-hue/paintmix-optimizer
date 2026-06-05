'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Palette, Camera, Droplets, Scale, Plus, History, Save,
  RotateCcw, ChevronRight, ChevronLeft, Upload, X, Edit3,
  Trash2, Eye, FlaskConical, Check, Loader2, Image as ImageIcon,
  Settings2, Paintbrush
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

// Types
interface DetectedColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  colorName: string;
  description: string;
}

interface MixItem {
  baseColorName: string;
  baseColorHex: string;
  grams: number;
  percentage: number;
}

interface MixResult {
  recipeId: string;
  items: MixItem[];
  totalGrams: number;
  totalVolumeMl: number;
  targetHex: string;
  achievedHex: string;
  achievedR: number;
  achievedG: number;
  achievedB: number;
  colorDifference: number;
  matchPercentage: number;
}

interface BaseColor {
  id: string;
  name: string;
  hex: string;
  red: number;
  green: number;
  blue: number;
  density: number;
  isActive: boolean;
}

interface Recipe {
  id: string;
  name: string | null;
  targetHex: string;
  targetR: number;
  targetG: number;
  targetB: number;
  volumeMl: number;
  weightG: number;
  safetyMargin: number;
  createdAt: string;
  items: {
    id: string;
    grams: number;
    percentage: number;
    baseColor: BaseColor;
  }[];
}

type Step = 1 | 2 | 3;

// Helper function
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export default function Home() {
  // Step state
  const [currentStep, setCurrentStep] = useState<Step>(1);

  // Step 1 - Color Input
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detectedColor, setDetectedColor] = useState<DetectedColor | null>(null);
  const [manualR, setManualR] = useState(128);
  const [manualG, setManualG] = useState(128);
  const [manualB, setManualB] = useState(128);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 2 - Mix Parameters
  const [volumeMl, setVolumeMl] = useState(500);
  const [weightG, setWeightG] = useState(600);
  const [safetyMargin, setSafetyMargin] = useState(5);

  // Step 3 - Result
  const [mixResult, setMixResult] = useState<MixResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // Bottom tabs
  const [baseColors, setBaseColors] = useState<BaseColor[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [recipesTotal, setRecipesTotal] = useState(0);
  const [recipesPage, setRecipesPage] = useState(1);
  const [isLoadingBaseColors, setIsLoadingBaseColors] = useState(false);
  const [isLoadingRecipes, setIsLoadingRecipes] = useState(false);

  // Dialogs
  const [addColorDialogOpen, setAddColorDialogOpen] = useState(false);
  const [editColorDialogOpen, setEditColorDialogOpen] = useState(false);
  const [saveRecipeDialogOpen, setSaveRecipeDialogOpen] = useState(false);
  const [recipeDetailDialogOpen, setRecipeDetailDialogOpen] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [editingColor, setEditingColor] = useState<BaseColor | null>(null);

  // New color form
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#FF8800');
  const [newColorR, setNewColorR] = useState(255);
  const [newColorG, setNewColorG] = useState(136);
  const [newColorB, setNewColorB] = useState(0);
  const [newColorDensity, setNewColorDensity] = useState(1.3);

  // Save recipe name
  const [recipeName, setRecipeName] = useState('');

  // Fetch base colors
  const fetchBaseColors = useCallback(async () => {
    setIsLoadingBaseColors(true);
    try {
      const res = await fetch('/api/base-colors');
      if (res.ok) {
        const data = await res.json();
        setBaseColors(data);
      }
    } catch {
      toast.error('Error al cargar los colores base');
    } finally {
      setIsLoadingBaseColors(false);
    }
  }, []);

  // Fetch recipes
  const fetchRecipes = useCallback(async (page: number = 1) => {
    setIsLoadingRecipes(true);
    try {
      const res = await fetch(`/api/recipes?page=${page}&limit=10`);
      if (res.ok) {
        const data = await res.json();
        setRecipes(data.recipes);
        setRecipesTotal(data.total);
        setRecipesPage(page);
      }
    } catch {
      toast.error('Error al cargar el historial');
    } finally {
      setIsLoadingRecipes(false);
    }
  }, []);

  // Seed database on first load
  useEffect(() => {
    const seedDB = async () => {
      try {
        await fetch('/api/seed', { method: 'POST' });
      } catch {
        // silently fail
      }
      fetchBaseColors();
      fetchRecipes(1);
    };
    seedDB();
  }, [fetchBaseColors, fetchRecipes]);

  // Handle image upload
  const handleImageUpload = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, sube solo archivos de imagen');
      return;
    }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setUploadedImage(e.target?.result as string);
    };
    reader.readAsDataURL(file);
    setDetectedColor(null);
  }, []);

  // Drag and drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleImageUpload(file);
  }, [handleImageUpload]);

  // Analyze color with VLM
  const analyzeColor = async () => {
    if (!imageFile) {
      toast.error('Por favor, sube una imagen primero');
      return;
    }
    setIsAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('image', imageFile);
      const res = await fetch('/api/analyze-color', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        setDetectedColor(data);
        setManualR(data.r);
        setManualG(data.g);
        setManualB(data.b);
        toast.success(`Color detectado: ${data.colorName}`);
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al analizar la imagen');
      }
    } catch {
      toast.error('Error de conexión al analizar la imagen');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Calculate mix
  const calculateMix = async () => {
    setIsCalculating(true);
    try {
      const res = await fetch('/api/calculate-mix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetR: manualR,
          targetG: manualG,
          targetB: manualB,
          volumeMl,
          weightG,
          safetyMargin: safetyMargin / 100,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setMixResult(data);
        setCurrentStep(3);
        toast.success('Fórmula calculada exitosamente');
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al calcular la mezcla');
      }
    } catch {
      toast.error('Error de conexión al calcular la mezcla');
    } finally {
      setIsCalculating(false);
    }
  };

  // Save recipe with name
  const saveRecipe = async () => {
    if (!mixResult) return;
    try {
      const res = await fetch(`/api/recipes/${mixResult.recipeId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: recipeName || `Mezcla ${mixResult.targetHex}` }),
      });
      if (res.ok) {
        toast.success('Receta guardada exitosamente');
        setSaveRecipeDialogOpen(false);
        setRecipeName('');
        fetchRecipes(1);
      }
    } catch {
      toast.error('Error al guardar la receta');
    }
  };

  // Add base color
  const addBaseColor = async () => {
    try {
      const res = await fetch('/api/base-colors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newColorName,
          hex: newColorHex,
          red: newColorR,
          green: newColorG,
          blue: newColorB,
          density: newColorDensity,
        }),
      });
      if (res.ok) {
        toast.success('Color base agregado exitosamente');
        setAddColorDialogOpen(false);
        resetColorForm();
        fetchBaseColors();
      } else {
        const data = await res.json();
        toast.error(data.error || 'Error al agregar el color');
      }
    } catch {
      toast.error('Error al agregar el color base');
    }
  };

  // Update base color
  const updateBaseColor = async () => {
    if (!editingColor) return;
    try {
      const res = await fetch(`/api/base-colors/${editingColor.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newColorName,
          hex: newColorHex,
          red: newColorR,
          green: newColorG,
          blue: newColorB,
          density: newColorDensity,
        }),
      });
      if (res.ok) {
        toast.success('Color base actualizado');
        setEditColorDialogOpen(false);
        setEditingColor(null);
        resetColorForm();
        fetchBaseColors();
      }
    } catch {
      toast.error('Error al actualizar el color');
    }
  };

  // Deactivate base color
  const deactivateBaseColor = async (id: string) => {
    try {
      const res = await fetch(`/api/base-colors/${id}`, { method: 'DELETE' });
      if (res.ok) {
        toast.success('Color base desactivado');
        fetchBaseColors();
      }
    } catch {
      toast.error('Error al desactivar el color');
    }
  };

  // View recipe detail
  const viewRecipeDetail = async (id: string) => {
    try {
      const res = await fetch(`/api/recipes/${id}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedRecipe(data);
        setRecipeDetailDialogOpen(true);
      }
    } catch {
      toast.error('Error al cargar la receta');
    }
  };

  // Reset form
  const resetColorForm = () => {
    setNewColorName('');
    setNewColorHex('#FF8800');
    setNewColorR(255);
    setNewColorG(136);
    setNewColorB(0);
    setNewColorDensity(1.3);
  };

  // Start editing a color
  const startEditColor = (color: BaseColor) => {
    setEditingColor(color);
    setNewColorName(color.name);
    setNewColorHex(color.hex);
    setNewColorR(color.red);
    setNewColorG(color.green);
    setNewColorB(color.blue);
    setNewColorDensity(color.density);
    setEditColorDialogOpen(true);
  };

  // Reset everything for new mix
  const startNewMix = () => {
    setCurrentStep(1);
    setUploadedImage(null);
    setImageFile(null);
    setDetectedColor(null);
    setManualR(128);
    setManualG(128);
    setManualB(128);
    setVolumeMl(500);
    setWeightG(600);
    setSafetyMargin(5);
    setMixResult(null);
    setRecipeName('');
  };

  // Current color hex from sliders
  const currentHex = rgbToHex(manualR, manualG, manualB);

  // Step indicators
  const steps = [
    { number: 1, label: 'Color', icon: Camera },
    { number: 2, label: 'Parámetros', icon: Scale },
    { number: 3, label: 'Fórmula', icon: FlaskConical },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-paint-border bg-gradient-to-r from-paint-warm/30 via-background to-paint-accent/10">
        <div className="max-w-5xl mx-auto px-4 py-4 sm:py-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground shadow-lg">
              <Palette className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                PaintMix Optimizer
              </h1>
              <p className="text-sm sm:text-base text-muted-foreground">
                Optimizador de Mezcla de Pinturas
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-6 space-y-6">
        {/* Step Indicator */}
        <div className="flex items-center justify-center gap-2 sm:gap-4">
          {steps.map((step, idx) => (
            <div key={step.number} className="flex items-center">
              <motion.button
                onClick={() => {
                  if (step.number === 1) setCurrentStep(1);
                  if (step.number === 2 && (detectedColor || currentStep > 1)) setCurrentStep(2);
                  if (step.number === 3 && mixResult) setCurrentStep(3);
                }}
                className={`flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-3 rounded-xl transition-all duration-300 ${
                  currentStep === step.number
                    ? 'bg-primary text-primary-foreground shadow-lg scale-105'
                    : currentStep > step.number
                    ? 'bg-primary/10 text-primary'
                    : 'bg-muted text-muted-foreground'
                }`}
                whileHover={{ scale: currentStep >= step.number ? 1.02 : 1 }}
                whileTap={{ scale: 0.98 }}
              >
                <step.icon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-sm font-medium hidden sm:inline">{step.label}</span>
                <span className="text-sm font-medium sm:hidden">{step.number}</span>
                {currentStep > step.number && (
                  <Check className="w-4 h-4" />
                )}
              </motion.button>
              {idx < steps.length - 1 && (
                <ChevronRight className="w-4 h-4 sm:w-6 sm:h-6 text-muted-foreground/40 mx-1 sm:mx-2" />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          {/* STEP 1: Color Input */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-paint-border shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Camera className="w-5 h-5 text-primary" />
                    Entrada de Color
                  </CardTitle>
                  <CardDescription>
                    Sube una foto del color deseado o ajústalo manualmente
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Upload Area */}
                    <div className="space-y-4">
                      <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        className={`relative border-2 border-dashed rounded-xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-300 ${
                          isDragging
                            ? 'dropzone-active border-primary bg-primary/5'
                            : 'border-paint-border hover:border-primary/50 hover:bg-paint-muted/30'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImageUpload(file);
                          }}
                        />
                        {uploadedImage ? (
                          <div className="relative">
                            <img
                              src={uploadedImage}
                              alt="Imagen subida"
                              className="max-h-48 mx-auto rounded-lg shadow-sm"
                            />
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setUploadedImage(null);
                                setImageFile(null);
                                setDetectedColor(null);
                                if (fileInputRef.current) fileInputRef.current.value = '';
                              }}
                              className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-md hover:bg-destructive/90"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="mx-auto w-16 h-16 rounded-full bg-paint-muted flex items-center justify-center">
                              <Upload className="w-8 h-8 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="text-base font-medium text-foreground">
                                Arrastra una imagen aquí
                              </p>
                              <p className="text-sm text-muted-foreground">
                                o haz clic para seleccionar
                              </p>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Analyze Button */}
                      <Button
                        onClick={analyzeColor}
                        disabled={!uploadedImage || isAnalyzing}
                        className="w-full h-12 text-base"
                        size="lg"
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Analizando...
                          </>
                        ) : (
                          <>
                            <Camera className="w-5 h-5 mr-2" />
                            Analizar Color con IA
                          </>
                        )}
                      </Button>
                    </div>

                    {/* Color Result & Manual Adjustment */}
                    <div className="space-y-4">
                      {/* Detected Color Swatch */}
                      {detectedColor ? (
                        <motion.div
                          initial={{ scale: 0.9, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center gap-4">
                            <div
                              className="w-24 h-24 rounded-xl shadow-lg border-2 border-white/50 swatch-animate"
                              style={{ backgroundColor: detectedColor.hex }}
                            />
                            <div className="flex-1 space-y-1">
                              <p className="font-bold text-lg">{detectedColor.colorName}</p>
                              <p className="text-sm text-muted-foreground">{detectedColor.description}</p>
                              <div className="flex gap-2 flex-wrap">
                                <Badge variant="secondary" className="font-mono">
                                  {detectedColor.hex}
                                </Badge>
                                <Badge variant="outline" className="font-mono">
                                  RGB({detectedColor.r}, {detectedColor.g}, {detectedColor.b})
                                </Badge>
                              </div>
                            </div>
                          </div>
                          <Separator />
                        </motion.div>
                      ) : (
                        <div className="flex items-center gap-4 p-4 rounded-xl bg-paint-muted/30 border border-paint-border">
                          <div className="w-16 h-16 rounded-lg bg-muted flex items-center justify-center">
                            <ImageIcon className="w-8 h-8 text-muted-foreground" />
                          </div>
                          <p className="text-sm text-muted-foreground">
                            Sube una imagen y analízala con IA, o ajusta el color manualmente con los controles de abajo
                          </p>
                        </div>
                      )}

                      {/* Manual RGB Sliders */}
                      <div className="space-y-4 p-4 rounded-xl bg-card border border-paint-border">
                        <div className="flex items-center justify-between">
                          <Label className="text-sm font-semibold">Ajuste Manual</Label>
                          <div
                            className="w-10 h-10 rounded-lg border shadow-sm"
                            style={{ backgroundColor: currentHex }}
                          />
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <Label className="text-xs font-medium text-red-600">Rojo</Label>
                              <span className="text-xs font-mono text-muted-foreground">{manualR}</span>
                            </div>
                            <Slider
                              value={[manualR]}
                              min={0}
                              max={255}
                              step={1}
                              onValueChange={([v]) => setManualR(v)}
                              className="[&_[role=slider]]:bg-red-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <Label className="text-xs font-medium text-green-600">Verde</Label>
                              <span className="text-xs font-mono text-muted-foreground">{manualG}</span>
                            </div>
                            <Slider
                              value={[manualG]}
                              min={0}
                              max={255}
                              step={1}
                              onValueChange={([v]) => setManualG(v)}
                              className="[&_[role=slider]]:bg-green-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between items-center">
                              <Label className="text-xs font-medium text-blue-600">Azul</Label>
                              <span className="text-xs font-mono text-muted-foreground">{manualB}</span>
                            </div>
                            <Slider
                              value={[manualB]}
                              min={0}
                              max={255}
                              step={1}
                              onValueChange={([v]) => setManualB(v)}
                              className="[&_[role=slider]]:bg-blue-500"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Label className="text-xs">Hex:</Label>
                          <Input
                            value={currentHex}
                            onChange={(e) => {
                              const hex = e.target.value;
                              if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
                                setManualR(parseInt(hex.slice(1, 3), 16));
                                setManualG(parseInt(hex.slice(3, 5), 16));
                                setManualB(parseInt(hex.slice(5, 7), 16));
                              }
                            }}
                            className="h-8 font-mono text-xs w-24"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Next Button */}
                  <div className="flex justify-end pt-2">
                    <Button
                      onClick={() => setCurrentStep(2)}
                      className="px-8"
                      size="lg"
                    >
                      Siguiente
                      <ChevronRight className="w-5 h-5 ml-1" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* STEP 2: Mix Parameters */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-paint-border shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <Scale className="w-5 h-5 text-primary" />
                    Parámetros de Mezcla
                  </CardTitle>
                  <CardDescription>
                    Define el volumen y peso total de la mezcla
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Color Reference */}
                  <div className="flex items-center gap-4 p-4 rounded-xl bg-paint-muted/30 border border-paint-border">
                    <div
                      className="w-14 h-14 rounded-lg shadow-md border"
                      style={{ backgroundColor: currentHex }}
                    />
                    <div>
                      <p className="text-sm font-medium">Color seleccionado</p>
                      <p className="text-xs font-mono text-muted-foreground">
                        {currentHex} — RGB({manualR}, {manualG}, {manualB})
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {/* Volume */}
                    <div className="space-y-3">
                      <Label htmlFor="volume" className="text-sm font-semibold flex items-center gap-2">
                        <Droplets className="w-4 h-4 text-primary" />
                        Volumen (ml)
                      </Label>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setVolumeMl(Math.max(10, volumeMl - 50))}
                          className="shrink-0"
                        >
                          -
                        </Button>
                        <Input
                          id="volume"
                          type="number"
                          value={volumeMl}
                          onChange={(e) => setVolumeMl(Math.max(1, parseFloat(e.target.value) || 1))}
                          className="text-center font-mono"
                          min={1}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setVolumeMl(volumeMl + 50)}
                          className="shrink-0"
                        >
                          +
                        </Button>
                      </div>
                    </div>

                    {/* Weight */}
                    <div className="space-y-3">
                      <Label htmlFor="weight" className="text-sm font-semibold flex items-center gap-2">
                        <Scale className="w-4 h-4 text-primary" />
                        Peso Total (g)
                      </Label>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setWeightG(Math.max(10, weightG - 50))}
                          className="shrink-0"
                        >
                          -
                        </Button>
                        <Input
                          id="weight"
                          type="number"
                          value={weightG}
                          onChange={(e) => setWeightG(Math.max(1, parseFloat(e.target.value) || 1))}
                          className="text-center font-mono"
                          min={1}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => setWeightG(weightG + 50)}
                          className="shrink-0"
                        >
                          +
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Safety Margin */}
                  <div className="space-y-3 p-4 rounded-xl bg-card border border-paint-border">
                    <div className="flex justify-between items-center">
                      <Label className="text-sm font-semibold flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-primary" />
                        Margen de Seguridad
                      </Label>
                      <Badge variant="secondary" className="font-mono text-sm">
                        {safetyMargin}%
                      </Badge>
                    </div>
                    <Slider
                      value={[safetyMargin]}
                      min={0}
                      max={15}
                      step={1}
                      onValueChange={([v]) => setSafetyMargin(v)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Se añadirá un {safetyMargin}% extra a cada componente para compensar pérdidas
                    </p>
                  </div>

                  {/* Navigation Buttons */}
                  <div className="flex justify-between pt-2">
                    <Button
                      variant="outline"
                      onClick={() => setCurrentStep(1)}
                      size="lg"
                    >
                      <ChevronLeft className="w-5 h-5 mr-1" />
                      Atrás
                    </Button>
                    <Button
                      onClick={calculateMix}
                      disabled={isCalculating}
                      size="lg"
                      className="px-8"
                    >
                      {isCalculating ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Calculando...
                        </>
                      ) : (
                        <>
                          <FlaskConical className="w-5 h-5 mr-2" />
                          Calcular Fórmula
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* STEP 3: Result/Formula */}
          {currentStep === 3 && mixResult && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-paint-border shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-xl">
                    <FlaskConical className="w-5 h-5 text-primary" />
                    Fórmula de Mezcla
                  </CardTitle>
                  <CardDescription>
                    Resultado optimizado para tu color deseado
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Color Comparison */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center space-y-2 p-4 rounded-xl bg-paint-muted/30 border border-paint-border">
                      <div
                        className="w-full h-20 sm:h-24 rounded-lg shadow-md mx-auto"
                        style={{ backgroundColor: mixResult.targetHex }}
                      />
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Objetivo</p>
                        <p className="font-mono text-sm">{mixResult.targetHex}</p>
                      </div>
                    </div>
                    <div className="text-center space-y-2 p-4 rounded-xl bg-paint-muted/30 border border-paint-border">
                      <div
                        className="w-full h-20 sm:h-24 rounded-lg shadow-md mx-auto"
                        style={{ backgroundColor: mixResult.achievedHex }}
                      />
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Logrado</p>
                        <p className="font-mono text-sm">{mixResult.achievedHex}</p>
                      </div>
                    </div>
                  </div>

                  {/* Match Percentage */}
                  <div className="text-center p-4 rounded-xl bg-primary/5 border border-primary/20">
                    <p className="text-sm text-muted-foreground mb-1">Precisión de coincidencia</p>
                    <p className="text-3xl font-bold text-primary">
                      {mixResult.matchPercentage}%
                    </p>
                    {mixResult.colorDifference > 0 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Diferencia: {mixResult.colorDifference.toFixed(1)} unidades RGB
                      </p>
                    )}
                  </div>

                  {/* Formula Table */}
                  <div className="rounded-xl border border-paint-border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-paint-muted/30">
                          <TableHead className="w-10">Color</TableHead>
                          <TableHead>Base</TableHead>
                          <TableHead className="text-right">Gramos</TableHead>
                          <TableHead className="text-right">%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {mixResult.items.map((item, idx) => (
                          <TableRow key={idx}>
                            <TableCell>
                              <div
                                className="w-7 h-7 rounded-md shadow-sm border"
                                style={{ backgroundColor: item.baseColorHex }}
                              />
                            </TableCell>
                            <TableCell className="font-medium">{item.baseColorName}</TableCell>
                            <TableCell className="text-right font-mono">{item.grams} g</TableCell>
                            <TableCell className="text-right font-mono">{item.percentage}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {/* Summary */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-paint-muted/30 border border-paint-border text-center">
                      <Droplets className="w-5 h-5 mx-auto mb-1 text-primary" />
                      <p className="text-xs text-muted-foreground">Peso Total</p>
                      <p className="text-xl font-bold">{mixResult.totalGrams} g</p>
                    </div>
                    <div className="p-4 rounded-xl bg-paint-muted/30 border border-paint-border text-center">
                      <Paintbrush className="w-5 h-5 mx-auto mb-1 text-primary" />
                      <p className="text-xs text-muted-foreground">Vol. Estimado</p>
                      <p className="text-xl font-bold">{mixResult.totalVolumeMl} ml</p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Dialog open={saveRecipeDialogOpen} onOpenChange={setSaveRecipeDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="flex-1" size="lg">
                          <Save className="w-5 h-5 mr-2" />
                          Guardar Receta
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Guardar Receta</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="space-y-2">
                            <Label htmlFor="recipe-name">Nombre de la receta</Label>
                            <Input
                              id="recipe-name"
                              placeholder="Ej: Naranja Sunset"
                              value={recipeName}
                              onChange={(e) => setRecipeName(e.target.value)}
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <DialogClose asChild>
                            <Button variant="outline">Cancelar</Button>
                          </DialogClose>
                          <Button onClick={saveRecipe}>Guardar</Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <Button
                      variant="outline"
                      onClick={startNewMix}
                      size="lg"
                      className="flex-1"
                    >
                      <RotateCcw className="w-5 h-5 mr-2" />
                      Nueva Mezcla
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom Tabs */}
        <Tabs defaultValue="history" className="mt-8">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="w-4 h-4" />
              Historial de Mezclas
            </TabsTrigger>
            <TabsTrigger value="colors" className="flex items-center gap-2">
              <Palette className="w-4 h-4" />
              Colores Base
            </TabsTrigger>
          </TabsList>

          {/* History Tab */}
          <TabsContent value="history">
            <Card className="border-paint-border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Historial de Mezclas</CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchRecipes(recipesPage)}
                  >
                    <RotateCcw className="w-4 h-4 mr-1" />
                    Actualizar
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingRecipes ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="flex items-center gap-4 p-3">
                        <Skeleton className="w-10 h-10 rounded-lg" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-48" />
                          <Skeleton className="h-3 w-32" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : recipes.length === 0 ? (
                  <div className="text-center py-12">
                    <History className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-muted-foreground">No hay recetas guardadas</p>
                    <p className="text-sm text-muted-foreground/70">Las mezclas calculadas aparecerán aquí</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-96">
                    <div className="space-y-2 custom-scrollbar">
                      {recipes.map((recipe) => (
                        <div
                          key={recipe.id}
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-paint-muted/30 transition-colors border border-transparent hover:border-paint-border"
                        >
                          <div
                            className="w-10 h-10 rounded-lg shadow-sm border shrink-0"
                            style={{ backgroundColor: recipe.targetHex }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">
                              {recipe.name || `Mezcla ${recipe.targetHex}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(recipe.createdAt).toLocaleDateString('es-ES', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })} — {recipe.volumeMl} ml / {recipe.weightG} g
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Badge variant="outline" className="font-mono text-xs">
                              {recipe.targetHex}
                            </Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => viewRecipeDetail(recipe.id)}
                              className="shrink-0"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}

                {/* Pagination */}
                {recipesTotal > 10 && (
                  <div className="flex justify-center gap-2 pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={recipesPage <= 1}
                      onClick={() => fetchRecipes(recipesPage - 1)}
                    >
                      Anterior
                    </Button>
                    <span className="text-sm text-muted-foreground self-center">
                      Página {recipesPage} de {Math.ceil(recipesTotal / 10)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={recipesPage >= Math.ceil(recipesTotal / 10)}
                      onClick={() => fetchRecipes(recipesPage + 1)}
                    >
                      Siguiente
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Base Colors Tab */}
          <TabsContent value="colors">
            <Card className="border-paint-border">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Colores Base</CardTitle>
                  <Dialog open={addColorDialogOpen} onOpenChange={setAddColorDialogOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" onClick={resetColorForm}>
                        <Plus className="w-4 h-4 mr-1" />
                        Agregar
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Agregar Color Base</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="color-name">Nombre</Label>
                          <Input
                            id="color-name"
                            placeholder="Ej: Rojo Carmesí"
                            value={newColorName}
                            onChange={(e) => setNewColorName(e.target.value)}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="color-r">Rojo</Label>
                            <Input
                              id="color-r"
                              type="number"
                              min={0}
                              max={255}
                              value={newColorR}
                              onChange={(e) => {
                                const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                                setNewColorR(v);
                                setNewColorHex(rgbToHex(v, newColorG, newColorB));
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="color-g">Verde</Label>
                            <Input
                              id="color-g"
                              type="number"
                              min={0}
                              max={255}
                              value={newColorG}
                              onChange={(e) => {
                                const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                                setNewColorG(v);
                                setNewColorHex(rgbToHex(newColorR, v, newColorB));
                              }}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="color-b">Azul</Label>
                            <Input
                              id="color-b"
                              type="number"
                              min={0}
                              max={255}
                              value={newColorB}
                              onChange={(e) => {
                                const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                                setNewColorB(v);
                                setNewColorHex(rgbToHex(newColorR, newColorG, v));
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div
                            className="w-16 h-16 rounded-lg shadow-md border"
                            style={{ backgroundColor: newColorHex }}
                          />
                          <div className="flex-1 space-y-2">
                            <Label htmlFor="color-hex-input">Hex</Label>
                            <Input
                              id="color-hex-input"
                              value={newColorHex}
                              onChange={(e) => {
                                const hex = e.target.value;
                                setNewColorHex(hex);
                                if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
                                  setNewColorR(parseInt(hex.slice(1, 3), 16));
                                  setNewColorG(parseInt(hex.slice(3, 5), 16));
                                  setNewColorB(parseInt(hex.slice(5, 7), 16));
                                }
                              }}
                              className="font-mono"
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="color-density">Densidad (g/ml)</Label>
                          <Input
                            id="color-density"
                            type="number"
                            step={0.1}
                            min={0.1}
                            value={newColorDensity}
                            onChange={(e) => setNewColorDensity(parseFloat(e.target.value) || 1.2)}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <DialogClose asChild>
                          <Button variant="outline">Cancelar</Button>
                        </DialogClose>
                        <Button onClick={addBaseColor} disabled={!newColorName}>
                          Agregar
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {isLoadingBaseColors ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {[1, 2, 3, 4, 5].map(i => (
                      <div key={i} className="space-y-2 p-3">
                        <Skeleton className="w-full h-16 rounded-lg" />
                        <Skeleton className="h-4 w-20 mx-auto" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {baseColors.map((color) => (
                      <div
                        key={color.id}
                        className="group relative p-3 rounded-xl border border-paint-border hover:border-primary/30 hover:shadow-md transition-all"
                      >
                        <div
                          className="w-full h-16 rounded-lg shadow-sm mb-2 border"
                          style={{ backgroundColor: color.hex }}
                        />
                        <p className="text-xs font-medium text-center truncate">{color.name}</p>
                        <p className="text-[10px] text-muted-foreground text-center font-mono">
                          {color.hex} · {color.density} g/ml
                        </p>
                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                          <Button
                            variant="secondary"
                            size="icon"
                            className="w-6 h-6"
                            onClick={() => startEditColor(color)}
                          >
                            <Edit3 className="w-3 h-3" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="icon"
                            className="w-6 h-6 text-destructive hover:text-destructive"
                            onClick={() => deactivateBaseColor(color.id)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t border-paint-border bg-paint-muted/20 mt-auto">
        <div className="max-w-5xl mx-auto px-4 py-4 text-center">
          <p className="text-xs text-muted-foreground">
            PaintMix Optimizer — Optimizador de Mezcla de Pinturas con IA
          </p>
        </div>
      </footer>

      {/* Edit Color Dialog */}
      <Dialog open={editColorDialogOpen} onOpenChange={setEditColorDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Color Base</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nombre</Label>
              <Input
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Rojo</Label>
                <Input
                  type="number"
                  min={0}
                  max={255}
                  value={newColorR}
                  onChange={(e) => {
                    const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                    setNewColorR(v);
                    setNewColorHex(rgbToHex(v, newColorG, newColorB));
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Verde</Label>
                <Input
                  type="number"
                  min={0}
                  max={255}
                  value={newColorG}
                  onChange={(e) => {
                    const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                    setNewColorG(v);
                    setNewColorHex(rgbToHex(newColorR, v, newColorB));
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label>Azul</Label>
                <Input
                  type="number"
                  min={0}
                  max={255}
                  value={newColorB}
                  onChange={(e) => {
                    const v = Math.min(255, Math.max(0, parseInt(e.target.value) || 0));
                    setNewColorB(v);
                    setNewColorHex(rgbToHex(newColorR, newColorG, v));
                  }}
                />
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-lg shadow-md border"
                style={{ backgroundColor: newColorHex }}
              />
              <div className="flex-1 space-y-2">
                <Label>Hex</Label>
                <Input
                  value={newColorHex}
                  onChange={(e) => {
                    const hex = e.target.value;
                    setNewColorHex(hex);
                    if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
                      setNewColorR(parseInt(hex.slice(1, 3), 16));
                      setNewColorG(parseInt(hex.slice(3, 5), 16));
                      setNewColorB(parseInt(hex.slice(5, 7), 16));
                    }
                  }}
                  className="font-mono"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Densidad (g/ml)</Label>
              <Input
                type="number"
                step={0.1}
                min={0.1}
                value={newColorDensity}
                onChange={(e) => setNewColorDensity(parseFloat(e.target.value) || 1.2)}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancelar</Button>
            </DialogClose>
            <Button onClick={updateBaseColor}>Actualizar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recipe Detail Dialog */}
      <Dialog open={recipeDetailDialogOpen} onOpenChange={setRecipeDetailDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selectedRecipe?.name || `Mezcla ${selectedRecipe?.targetHex}`}
            </DialogTitle>
          </DialogHeader>
          {selectedRecipe && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-20 h-20 rounded-lg shadow-md border"
                  style={{ backgroundColor: selectedRecipe.targetHex }}
                />
                <div className="space-y-1">
                  <p className="font-mono text-sm">{selectedRecipe.targetHex}</p>
                  <p className="text-xs text-muted-foreground">
                    RGB({selectedRecipe.targetR}, {selectedRecipe.targetG}, {selectedRecipe.targetB})
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedRecipe.volumeMl} ml / {selectedRecipe.weightG} g
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Margen: {(selectedRecipe.safetyMargin * 100).toFixed(0)}%
                  </p>
                </div>
              </div>
              <Separator />
              <div className="space-y-2">
                <p className="text-sm font-semibold">Componentes:</p>
                {selectedRecipe.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-md shadow-sm border shrink-0"
                      style={{ backgroundColor: item.baseColor.hex }}
                    />
                    <span className="text-sm flex-1">{item.baseColor.name}</span>
                    <span className="text-sm font-mono">{item.grams} g</span>
                    <Badge variant="outline" className="text-xs font-mono">
                      {item.percentage}%
                    </Badge>
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Creada: {new Date(selectedRecipe.createdAt).toLocaleString('es-ES')}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
