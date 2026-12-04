import {InputControl, SelectControl, TextareaControl} from '../../form-controls.tsx';
import { PappyButton as Button, PappyForm as Form } from '../controls.tsx';
import React, { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, doc, setDoc, addDoc, deleteDoc, query, where, orderBy } from '../local-db.ts';
import { db } from '../local-db.ts';
import { Meal, Recipe, MealType, OperationType, User } from '../types.ts';
import { handleFirestoreError, cn } from '../lib/utils.ts';
import { Utensils, Plus, Trash2, Search, BookOpen, Calendar, Clock, ChevronRight, Image as ImageIcon, X, ChefHat, ChevronLeft, Flag, Sparkles, Loader2, Save } from 'lucide-react';
import { format, isSameDay, startOfWeek, addDays, eachDayOfInterval, endOfWeek, subWeeks, addWeeks, startOfMonth, endOfMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { isHoliday } from '../constants/holidays.ts';
import { SectionLayout } from './SectionLayout.tsx';

export function MealsView({ currentUser, childId }: { currentUser: any, childId: string }) {
  const [activeSubTab, setActiveSubTab] = useState<'menu' | 'recipes'>('menu');
  const [meals, setMeals] = useState<Meal[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [isAddingMeal, setIsAddingMeal] = useState(false);
  const [isAddingRecipe, setIsAddingRecipe] = useState(false);
  const [viewingRecipe, setViewingRecipe] = useState<Recipe | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<MealType | 'all'>('all');

  // Meal Form State
  const [mealType, setMealType] = useState<MealType>('desayuno');
  const [isMealTypeLocked, setIsMealTypeLocked] = useState(false);
  const [mealDescription, setMealDescription] = useState('');
  const [mealRecipeId, setMealRecipeId] = useState('');
  const [mealPhoto, setMealPhoto] = useState('');

  // Recipe Form State
  const [recipeTitle, setRecipeTitle] = useState('');
  const [recipeDescription, setRecipeDescription] = useState('');
  const [recipeIngredients, setRecipeIngredients] = useState<string[]>(['']);
  const [recipeInstructions, setRecipeInstructions] = useState('');
  const [recipeType, setRecipeType] = useState<MealType>('almuerzo');
  const [recipePhoto, setRecipePhoto] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!childId) return;

    // Optimization: Only fetch meals for the current month view
    const monthStart = startOfWeek(startOfMonth(currentDate), { weekStartsOn: 1 });
    const monthEnd = endOfWeek(endOfMonth(currentDate), { weekStartsOn: 1 });
    const startStr = format(monthStart, 'yyyy-MM-dd');
    const endStr = format(monthEnd, 'yyyy-MM-dd');

    const qMeals = query(
      collection(db, `children/${childId}/meals`),
      where('date', '>=', startStr),
      where('date', '<=', endStr)
    );

    const unsubscribeMeals = onSnapshot(
      qMeals,
      (snapshot) => {
        const newMeals: Meal[] = [];
        snapshot.forEach(doc => {
          newMeals.push({ id: doc.id, ...doc.data() } as Meal);
        });
        setMeals(newMeals);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/meals`)
    );

    const unsubscribeRecipes = onSnapshot(
      query(collection(db, `children/${childId}/recipes`), orderBy('title', 'asc')),
      (snapshot) => {
        const newRecipes: Recipe[] = [];
        snapshot.forEach(doc => {
          newRecipes.push({ id: doc.id, ...doc.data() } as Recipe);
        });
        setRecipes(newRecipes);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `children/${childId}/recipes`)
    );

    return () => {
      unsubscribeMeals();
      unsubscribeRecipes();
    };
  }, [childId, currentDate]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'meal' | 'recipe') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 600;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; }
        } else {
          if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        if (target === 'meal') setMealPhoto(dataUrl);
        else setRecipePhoto(dataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      await addDoc(collection(db, `children/${childId}/meals`), {
        date: dateStr,
        type: mealType,
        description: mealDescription,
        recipeId: mealRecipeId || null,
        photoUrl: mealPhoto || null,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString()
      });
      setIsAddingMeal(false);
      setMealDescription('');
      setMealRecipeId('');
      setMealPhoto('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/meals`);
    }
  };

  const handleAddRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, `children/${childId}/recipes`), {
        title: recipeTitle,
        description: recipeDescription,
        ingredients: recipeIngredients.filter(i => i.trim() !== ''),
        instructions: recipeInstructions,
        type: recipeType,
        photoUrl: recipePhoto || null,
        createdBy: currentUser.uid,
        createdAt: new Date().toISOString()
      });
      setIsAddingRecipe(false);
      setRecipeTitle('');
      setRecipeDescription('');
      setRecipeIngredients(['']);
      setRecipeInstructions('');
      setRecipePhoto('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `children/${childId}/recipes`);
    }
  };

  const handleDeleteMeal = async (id: string) => {
    try {
      await deleteDoc(doc(db, `children/${childId}/meals`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `children/${childId}/meals/${id}`);
    }
  };

  const handleDeleteRecipe = async (id: string) => {
    try {
      await deleteDoc(doc(db, `children/${childId}/recipes`, id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `children/${childId}/recipes/${id}`);
    }
  };

  const filteredRecipes = recipes.filter(r => {
    const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         r.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || r.type === filterType;
    return matchesSearch && matchesType;
  });

  const selectedDateStr = format(selectedDate, 'yyyy-MM-dd');
  
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  const mealTypeLabels: Record<MealType, string> = {
    desayuno: 'Desayuno',
    almuerzo: 'Almuerzo',
    cena: 'Cena',
    snack: 'Snack'
  };

  const mealTypeColors: Record<MealType, string> = {
    desayuno: 'bg-orange-100 text-orange-700 border-orange-200',
    almuerzo: 'bg-green-100 text-green-700 border-green-200',
    cena: 'bg-blue-100 text-blue-700 border-blue-200',
    snack: 'bg-purple-100 text-purple-700 border-purple-200'
  };

  return (
    <SectionLayout
      title="Alimentación"
      subtitle="Menú diario y recetario familiar"
      headerAction={
        <div className="flex bg-white p-1 rounded-xl shadow-sm border border-gray-200">
          <Button onClick={() => setActiveSubTab('menu')} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2", activeSubTab === 'menu' ? "bg-blue-600 text-white shadow-md" : "text-gray-600 hover:bg-gray-50")}><Calendar size={16} /> Menú</Button>
          <Button onClick={() => setActiveSubTab('recipes')} className={cn("px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-2", activeSubTab === 'recipes' ? "bg-blue-600 text-white shadow-md" : "text-gray-600 hover:bg-gray-50")}><BookOpen size={16} /> Recetas</Button>
        </div>
      }
      fullWidth
    >

      {activeSubTab === 'menu' ? (
        <div className="space-y-6">
          {/* Week Navigation */}
          <div className="bg-white p-4 rounded-3xl shadow-sm border border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button 
                onClick={() => setCurrentDate(subWeeks(currentDate, 1))}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
              >
                <ChevronLeft size={24} />
              </Button>
              <h3 className="text-xl font-black tracking-tight text-gray-900 capitalize">
                {format(weekStart, "d 'de' MMMM", { locale: es })} - {format(weekEnd, "d 'de' MMMM, yyyy", { locale: es })}
              </h3>
              <Button 
                onClick={() => setCurrentDate(addWeeks(currentDate, 1))}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-600"
              >
                <ChevronRight size={24} />
              </Button>
            </div>
            <Button 
              onClick={() => {
                setCurrentDate(new Date());
                setSelectedDate(new Date());
              }}
              className="text-sm font-bold text-blue-600 hover:bg-blue-50 px-4 py-2 rounded-xl transition-all"
            >
              Hoy
            </Button>
          </div>

          {/* Weekly Grid */}
          <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
            {weekDays.map((day) => {
              const dateStr = format(day, 'yyyy-MM-dd');
              const dayMeals = meals.filter(m => m.date === dateStr);
              const isToday = isSameDay(day, new Date());
              const isSelected = isSameDay(day, selectedDate);
              const holiday = isHoliday(dateStr);

              return (
                <div 
                  key={dateStr}
                  onClick={() => setSelectedDate(day)}
                  className={cn(
                    "flex flex-col bg-white rounded-3xl border transition-all cursor-pointer overflow-hidden min-h-[300px]",
                    isSelected ? "border-blue-500 ring-2 ring-blue-500/20 shadow-lg" : "border-gray-200 hover:border-blue-200",
                    isToday && !isSelected && "border-blue-200 bg-blue-50/30"
                  )}
                >
                  {/* Day Header */}
                  <div className={cn(
                    "p-3 text-center border-b",
                    isSelected ? "bg-blue-600 text-white border-blue-600" : "bg-gray-50 text-gray-900 border-gray-100",
                    isToday && !isSelected && "bg-blue-100/50"
                  )}>
                    <p className="text-xs font-bold uppercase tracking-widest opacity-80">
                      {format(day, 'EEEE', { locale: es })}
                    </p>
                    <p className="text-lg font-black">
                      {format(day, 'd')}
                    </p>
                    {holiday && (
                      <div className={cn(
                        "mt-1 flex items-center justify-center gap-1 text-xs font-bold uppercase truncate px-1",
                        isSelected ? "text-blue-100" : "text-red-600"
                      )}>
                        <Flag size={8} />
                        <span className="truncate">{holiday.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Meals Content */}
                  <div className="flex-1 p-2 space-y-2 overflow-y-auto">
                    {(['desayuno', 'almuerzo', 'cena', 'snack'] as MealType[]).map(type => {
                      const meal = dayMeals.find(m => m.type === type);
                      if (!meal) return null;
                      return (
                        <div 
                          key={meal.id} 
                          onClick={(e) => {
                            const recipe = recipes.find(r => r.id === meal.recipeId);
                            if (recipe) {
                              e.stopPropagation();
                              setViewingRecipe(recipe);
                            }
                          }}
                          className={cn(
                            "p-2 rounded-xl border text-xs md:text-xs font-medium group",
                            mealTypeColors[type],
                            meal.recipeId && "cursor-pointer hover:brightness-95 transition-all"
                          )}
                        >
                          <div className="flex justify-between items-start gap-1">
                            <span className="font-black uppercase tracking-tighter opacity-70">{mealTypeLabels[type]}</span>
                            <Button 
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteMeal(meal.id!);
                              }}
                              className="opacity-0 group-hover:opacity-100 hover:text-red-600 transition-all"
                            >
                              <X size={10} />
                            </Button>
                          </div>
                          <p className="mt-1 font-bold line-clamp-2 leading-tight">{meal.description}</p>
                          {meal.photoUrl && (
                            <div className="mt-1.5 rounded-lg overflow-hidden h-12 border border-black/5">
                              <img src={meal.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    
                    {dayMeals.length === 0 && (
                      <div className="h-full flex flex-col items-center justify-center py-8 opacity-20">
                        <Utensils size={24} />
                        <p className="text-xs font-bold mt-2">Vacío</p>
                      </div>
                    )}
                  </div>

                  {/* Add Button */}
                  <Button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDate(day);
                      setMealType('desayuno');
                      setIsMealTypeLocked(false);
                      setIsAddingMeal(true);
                    }}
                    className="w-full py-2 flex items-center justify-center text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-all border-t border-gray-50"
                  >
                    <Plus size={16} />
                  </Button>
                </div>
              );
            })}
          </div>

          {/* Selected Day Detail (Mobile/Quick View) */}
          {selectedDate && (
            <div className="bg-white p-4 rounded-3xl shadow-xl border border-gray-100 animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h4 className="text-2xl font-black text-gray-900 capitalize">
                    {format(selectedDate, "EEEE, d 'de' MMMM", { locale: es })}
                  </h4>
                  {isHoliday(format(selectedDate, 'yyyy-MM-dd')) && (
                    <p className="text-red-600 font-bold text-sm flex items-center gap-1 mt-1">
                      <Flag size={14} /> {isHoliday(format(selectedDate, 'yyyy-MM-dd'))?.name}
                    </p>
                  )}
                </div>
                <Button 
                  onClick={() => {
                    setIsMealTypeLocked(false);
                    setIsAddingMeal(true);
                  }}
                  className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                >
                  <Plus size={20} /> Planificar
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {(['desayuno', 'almuerzo', 'cena', 'snack'] as MealType[]).map(type => {
                  const meal = meals.filter(m => m.date === format(selectedDate, 'yyyy-MM-dd')).find(m => m.type === type);
                  const recipe = meal ? recipes.find(r => r.id === meal.recipeId) : null;

                  return (
                    <div key={type} className={cn(
                      "rounded-2xl border p-4 flex flex-col h-full",
                      meal ? mealTypeColors[type] : "bg-gray-50 border-gray-100 border-dashed opacity-50"
                    )}>
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-xs font-black uppercase tracking-widest opacity-70">{mealTypeLabels[type]}</span>
                        {meal && (
                          <Button onClick={() => handleDeleteMeal(meal.id!)} className="text-gray-400 hover:text-red-600 transition-colors">
                            <Trash2 size={16} />
                          </Button>
                        )}
                      </div>

                      {meal ? (
                        <div className="flex-1 flex flex-col">
                          <h5 className="font-bold text-gray-900 mb-2">{meal.description}</h5>
                          {meal.photoUrl && (
                            <div className="rounded-xl overflow-hidden h-32 mb-3 border border-black/5">
                              <img src={meal.photoUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                            </div>
                          )}
                          {recipe && (
                            <div 
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingRecipe(recipe);
                              }}
                              className="mt-auto p-2 bg-white/50 rounded-lg flex items-center justify-between cursor-pointer hover:bg-white transition-colors"
                            >
                              <div className="flex items-center gap-2 overflow-hidden">
                                <ChefHat size={14} className="text-blue-600 shrink-0" />
                                <span className="text-xs font-bold truncate">{recipe.title}</span>
                              </div>
                              <ChevronRight size={14} className="text-gray-400" />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div 
                          onClick={() => {
                            setMealType(type);
                            setIsMealTypeLocked(true);
                            setIsAddingMeal(true);
                          }}
                          className="flex-1 flex flex-col items-center justify-center py-4 gap-2 cursor-pointer hover:bg-gray-100/50 transition-all group/meal"
                        >
                          <div className="w-12 h-12 rounded-full border-2 border-dashed border-gray-200 flex items-center justify-center text-gray-300 group-hover/meal:border-blue-300 group-hover/meal:text-blue-500 transition-all">
                            <Plus size={24} />
                          </div>
                          <p className="text-xs font-bold text-gray-400 group-hover/meal:text-blue-600 transition-colors">Planificar {mealTypeLabels[type]}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : activeSubTab === 'recipes' ? (
        <div className="space-y-6">
          {/* Recipes Search & Filters */}
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
              <InputControl
                type="text" 
                placeholder="Buscar recetas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-gray-200 rounded-2xl pl-12 pr-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none shadow-sm"
              />
            </div>
            <SelectControl
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as any)}
              className="bg-white border border-gray-200 rounded-2xl px-4 py-3 text-gray-900 focus:ring-2 focus:ring-blue-500 outline-none shadow-sm font-medium"
            >
              <option value="all">Todas las categorías</option>
              <option value="desayuno">Desayunos</option>
              <option value="almuerzo">Almuerzos</option>
              <option value="cena">Cenas</option>
              <option value="snack">Snacks</option>
            </SelectControl>
            <Button 
              onClick={() => setIsAddingRecipe(true)}
              className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
            >
              <Plus size={20} /> Nueva Receta
            </Button>
          </div>

          {/* Recipes Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredRecipes.map(recipe => (
              <div key={recipe.id} className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden group flex flex-col">
                <div className="relative h-48">
                  {recipe.photoUrl ? (
                    <img src={recipe.photoUrl} alt={recipe.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-300">
                      <Utensils size={48} />
                    </div>
                  )}
                  <div className="absolute top-4 left-4">
                    <span className={cn("px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-widest shadow-sm", mealTypeColors[recipe.type])}>
                      {mealTypeLabels[recipe.type]}
                    </span>
                  </div>
                  <Button 
                    onClick={() => handleDeleteRecipe(recipe.id!)}
                    className="absolute top-4 right-4 p-2 bg-white/90 backdrop-blur-sm rounded-full text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all shadow-sm"
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h4 className="text-xl font-black tracking-tight text-gray-900 mb-2">{recipe.title}</h4>
                  <p className="text-sm text-gray-500 line-clamp-2 mb-4 flex-1">{recipe.description}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-gray-50 mt-auto">
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-gray-400" />
                      <span className="text-xs text-gray-500 font-medium">{recipe.ingredients.length} ingredientes</span>
                    </div>
                    <Button 
                      onClick={() => setViewingRecipe(recipe)}
                      className="text-blue-600 text-sm font-bold hover:underline"
                    >
                      Ver detalles
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {filteredRecipes.length === 0 && (
            <div className="bg-white rounded-3xl border-2 border-dashed border-gray-200 p-12 text-center flex flex-col items-center justify-center min-h-[300px]">
              <BookOpen size={48} className="text-gray-200 mb-4" />
              <h3 className="text-lg font-black tracking-tight text-gray-900 mb-1">No se encontraron recetas</h3>
              <p className="text-gray-500">Intenta con otra búsqueda o crea una nueva receta.</p>
            </div>
          )}
        </div>
      ) : null}

      {/* Recipe Details Modal */}
      {viewingRecipe && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="relative h-64 md:h-80">
              {viewingRecipe.photoUrl ? (
                <img src={viewingRecipe.photoUrl} alt={viewingRecipe.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-300">
                  <Utensils size={64} />
                </div>
              )}
              <Button 
                onClick={() => setViewingRecipe(null)}
                className="absolute top-4 right-4 p-2 bg-black/20 hover:bg-black/40 text-white rounded-full backdrop-blur-md transition-all"
              >
                <X size={24} />
              </Button>
              <div className="absolute bottom-4 left-6">
                <span className={cn("px-4 py-1.5 rounded-full text-xs font-black border uppercase tracking-widest shadow-lg backdrop-blur-md", mealTypeColors[viewingRecipe.type])}>
                  {mealTypeLabels[viewingRecipe.type]}
                </span>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-8">
              <div>
                <h3 className="text-3xl font-black text-gray-900 mb-2">{viewingRecipe.title}</h3>
                <p className="text-gray-500 leading-relaxed italic">{viewingRecipe.description}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-1">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <Utensils size={14} /> Ingredientes
                  </h4>
                  <ul className="space-y-3">
                    {viewingRecipe.ingredients.map((ing, idx) => (
                      <li key={idx} className="text-sm text-gray-700 flex items-start gap-3">
                        <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                        {ing}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="md:col-span-2">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <ChefHat size={14} /> Preparación
                  </h4>
                  <div className="text-sm text-gray-700 whitespace-pre-wrap leading-loose bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    {viewingRecipe.instructions}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex justify-end">
              <Button 
                onClick={() => setViewingRecipe(null)}
                className="px-8 py-3 bg-gray-900 text-white rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-lg"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Add Meal Modal */}
      {isAddingMeal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Utensils className="text-blue-600" size={24} /> Planificar Comida
              </h3>
              <Button onClick={() => setIsAddingMeal(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                <X size={24} />
              </Button>
            </div>
            
            <Form onSubmit={handleAddMeal} className="p-4 space-y-6 overflow-y-auto">
<div className={cn("grid grid-cols-2 gap-3", isMealTypeLocked && "hidden")}>
                {(['desayuno', 'almuerzo', 'cena', 'snack'] as MealType[]).map(type => (
                  <Button
                    key={type}
                    type="button"
                    onClick={() => setMealType(type)}
                    className={cn(
                      "py-3 px-4 rounded-xl text-sm font-bold border transition-all uppercase tracking-wider",
                      mealType === type ? "bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                    )}
                  >
                    {mealTypeLabels[type]}
                  </Button>
                ))}
              </div>

              {isMealTypeLocked && (
                <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-lg", mealTypeColors[mealType])}>
                      <Utensils size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-black text-blue-400 uppercase tracking-widest leading-none mb-1">Planificando</p>
                      <p className="text-sm font-bold text-blue-700">{mealTypeLabels[mealType]}</p>
                    </div>
                  </div>
                  <Button 
                    type="button" 
                    onClick={() => setIsMealTypeLocked(false)}
                    className="text-xs font-black text-blue-600 uppercase tracking-widest hover:underline"
                  >
                    Cambiar
                  </Button>
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Descripción de la comida *</label>
                <InputControl
                  required
                  type="text"
                  value={mealDescription}
                  onChange={(e) => setMealDescription(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ej. Pasta con salsa boloñesa"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Vincular Receta (Opcional)</label>
                <SelectControl
                  value={mealRecipeId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    setMealRecipeId(selectedId);
                    if (selectedId) {
                      const recipe = recipes.find(r => r.id === selectedId);
                      if (recipe) {
                        setMealDescription(recipe.title);
                        if (recipe.photoUrl) {
                          setMealPhoto(recipe.photoUrl);
                        }
                      }
                    }
                  }}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  <option value="">Ninguna receta seleccionada</option>
                  {recipes.map(r => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </SelectControl>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Foto de la comida</label>
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-48 rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:bg-gray-100 transition-all"
                >
                  {mealPhoto ? (
                    <img src={mealPhoto} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <ImageIcon className="text-gray-300 mb-2" size={48} />
                      <p className="text-sm text-gray-400 font-medium">Haz clic para subir una foto</p>
                    </>
                  )}
                </div>
                <InputControl type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={(e) => handleImageUpload(e, 'meal')} />
              </div>

              <div className="flex gap-3 pt-4">
                <Button 
                  type="button" 
                  onClick={() => setIsAddingMeal(false)}
                  className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                >
                  Cancelar
                </Button>
                <Button 
                  type="submit"
                  className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                >
                  Guardar Comida
                </Button>
              </div>
            </Form>
          </div>
        </div>
      )}

      {/* Add Recipe Modal */}
      {isAddingRecipe && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <BookOpen className="text-blue-600" size={24} /> Nueva Receta
              </h3>
              <Button onClick={() => setIsAddingRecipe(false)} className="p-2 hover:bg-gray-200 rounded-full transition-colors">
                <X size={24} />
              </Button>
            </div>
            
            <Form onSubmit={handleAddRecipe} className="p-4 space-y-6 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Título de la receta *</label>
                    <InputControl
                      required
                      type="text"
                      value={recipeTitle}
                      onChange={(e) => setRecipeTitle(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="Ej. Albóndigas Caseras"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Categoría *</label>
                    <SelectControl
                      value={recipeType}
                      onChange={(e) => setRecipeType(e.target.value as any)}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                    >
                      <option value="desayuno">Desayuno</option>
                      <option value="almuerzo">Almuerzo</option>
                      <option value="cena">Cena</option>
                      <option value="snack">Snack</option>
                    </SelectControl>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Breve descripción</label>
                    <TextareaControl
                      value={recipeDescription}
                      onChange={(e) => setRecipeDescription(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-4 py-3 h-24 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                      placeholder="Una receta deliciosa y nutritiva..."
                    />
                  </div>
                </div>
                
                <div className="space-y-4">
                  <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Foto de la receta</label>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-full min-h-[200px] rounded-2xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:bg-gray-100 transition-all"
                  >
                    {recipePhoto ? (
                      <img src={recipePhoto} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <>
                        <ImageIcon className="text-gray-300 mb-2" size={48} />
                        <p className="text-sm text-gray-400 font-medium">Subir foto</p>
                      </>
                    )}
                  </div>
                  <InputControl type="file" accept="image/*" className="hidden" ref={fileInputRef} onChange={(e) => handleImageUpload(e, 'recipe')} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Ingredientes</label>
                <div className="space-y-2">
                  {recipeIngredients.map((ingredient, index) => (
                    <div key={index} className="flex gap-2">
                      <InputControl
                        type="text"
                        value={ingredient}
                        onChange={(e) => {
                          const newIngredients = [...recipeIngredients];
                          newIngredients[index] = e.target.value;
                          setRecipeIngredients(newIngredients);
                        }}
                        className="flex-1 border border-gray-200 rounded-xl px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder={`Ingrediente ${index + 1}`}
                      />
                      <Button 
                        type="button"
                        onClick={() => {
                          if (recipeIngredients.length > 1) {
                            setRecipeIngredients(recipeIngredients.filter((_, i) => i !== index));
                          }
                        }}
                        className="p-2 text-gray-400 hover:text-red-500"
                      >
                        <X size={18} />
                      </Button>
                    </div>
                  ))}
                  <Button 
                    type="button"
                    onClick={() => setRecipeIngredients([...recipeIngredients, ''])}
                    className="text-blue-600 text-sm font-bold flex items-center gap-1 hover:underline"
                  >
                    <Plus size={16} /> Agregar ingrediente
                  </Button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2 uppercase tracking-wider">Instrucciones de preparación *</label>
                <TextareaControl
                  required
                  value={recipeInstructions}
                  onChange={(e) => setRecipeInstructions(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 h-48 focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  placeholder="Paso 1: Cortar las verduras... Paso 2: Cocinar a fuego lento..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button 
                  type="button" 
                  onClick={() => setIsAddingRecipe(false)}
                  className="flex-1 py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                >
                  Cancelar
                </Button>
                <Button 
                  type="submit"
                  className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                >
                  Guardar Receta
                </Button>
              </div>
            </Form>
          </div>
        </div>
      )}
    </SectionLayout>
  );
}

