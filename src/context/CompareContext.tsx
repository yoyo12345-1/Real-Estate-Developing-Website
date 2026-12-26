import React, { createContext, useCallback, useContext, useState } from 'react';
import { useToast } from './ToastContext.tsx';
import type { PropertyItem } from '../types.ts';

interface CompareContextValue {
  compareItems: PropertyItem[];
  isCompared: (id: number) => boolean;
  toggleCompare: (property: PropertyItem) => void;
  removeCompare: (id: number) => void;
  clearCompare: () => void;
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  quickViewProperty: PropertyItem | null;
  openQuickView: (property: PropertyItem) => void;
  closeQuickView: () => void;
  updatePropertyFavoriteState: (id: number, isFavorited: boolean) => void;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [compareItems, setCompareItems] = useState<PropertyItem[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [quickViewProperty, setQuickViewProperty] = useState<PropertyItem | null>(null);

  const isCompared = useCallback(
    (id: number) => compareItems.some((p) => p.id === id),
    [compareItems],
  );

  const toggleCompare = useCallback(
    (property: PropertyItem) => {
      setCompareItems((prev) => {
        if (prev.some((p) => p.id === property.id)) {
          showToast(`Removed ${property.title} from comparison.`, 'info');
          return prev.filter((p) => p.id !== property.id);
        }
        if (prev.length >= 3) {
          showToast('You can compare up to 3 properties side by side.', 'info');
          return prev;
        }
        showToast(`Added ${property.title} to comparison.`, 'success');
        return [...prev, property];
      });
    },
    [showToast],
  );

  const removeCompare = useCallback((id: number) => {
    setCompareItems((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareItems([]);
    setCompareOpen(false);
  }, []);

  const openQuickView = useCallback((property: PropertyItem) => {
    setQuickViewProperty(property);
  }, []);

  const closeQuickView = useCallback(() => {
    setQuickViewProperty(null);
  }, []);

  const updatePropertyFavoriteState = useCallback((id: number, isFavorited: boolean) => {
    setCompareItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isFavorited } : p)),
    );
    setQuickViewProperty((prev) =>
      prev && prev.id === id ? { ...prev, isFavorited } : prev,
    );
  }, []);

  return (
    <CompareContext.Provider
      value={{
        compareItems,
        isCompared,
        toggleCompare,
        removeCompare,
        clearCompare,
        compareOpen,
        setCompareOpen,
        quickViewProperty,
        openQuickView,
        closeQuickView,
        updatePropertyFavoriteState,
      }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used inside CompareProvider');
  return ctx;
}
