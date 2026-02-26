import { createContext, useContext, useEffect, useState } from 'react';

interface ThemeContextType {
  theme: string;
  setTheme: (theme: string) => void;
  applyTheme: (themeName: string, customColor?: string) => void;
  customColor?: string;
  setCustomColor: (color: string) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const themeColors = {
  indigo: { primary: 'hsl(238.3, 83.5%, 67%)', primaryHover: 'hsl(238.3, 83.5%, 57%)' },
  purple: { primary: 'hsl(262, 83%, 67%)', primaryHover: 'hsl(262, 83%, 57%)' },
  pink: { primary: 'hsl(330, 81%, 60%)', primaryHover: 'hsl(330, 81%, 50%)' },
  red: { primary: 'hsl(0, 72%, 51%)', primaryHover: 'hsl(0, 72%, 41%)' },
  orange: { primary: 'hsl(25, 95%, 53%)', primaryHover: 'hsl(25, 95%, 43%)' },
  yellow: { primary: 'hsl(48, 96%, 53%)', primaryHover: 'hsl(48, 96%, 43%)' },
  green: { primary: 'hsl(142, 71%, 45%)', primaryHover: 'hsl(142, 71%, 35%)' },
  teal: { primary: 'hsl(173, 80%, 40%)', primaryHover: 'hsl(173, 80%, 30%)' },
  cyan: { primary: 'hsl(199, 89%, 48%)', primaryHover: 'hsl(199, 89%, 38%)' },
  blue: { primary: 'hsl(221, 83%, 53%)', primaryHover: 'hsl(221, 83%, 43%)' },
  slate: { primary: 'hsl(215, 16%, 47%)', primaryHover: 'hsl(215, 16%, 37%)' },
  dark: { primary: 'hsl(215, 28%, 17%)', primaryHover: 'hsl(215, 28%, 7%)' },
};

// Helper function to convert hex to HSL
function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('indigo');
  const [customColor, setCustomColor] = useState('#6366f1');

  const applyTheme = (themeName: string, customColorValue?: string) => {
    if (themeName === 'custom' || themeName.startsWith('custom_')) {
      const colorToUse = themeName.startsWith('custom_')
        ? `#${themeName.slice(7)}`
        : (customColorValue || customColor);
      const hsl = hexToHsl(colorToUse);

      // Apply custom color
      document.documentElement.style.setProperty('--primary', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`);
      document.documentElement.style.setProperty('--primary-hover', `hsl(${hsl.h}, ${hsl.s}%, ${Math.max(hsl.l - 10, 0)}%)`);
      document.documentElement.style.setProperty('--ring', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`);

      // Light variants for background
      document.documentElement.style.setProperty('--primary-50', `hsl(${hsl.h}, ${hsl.s}%, 95%)`);
      document.documentElement.style.setProperty('--primary-100', `hsl(${hsl.h}, ${hsl.s}%, 90%)`);

      if (themeName.startsWith('custom_')) {
        setCustomColor(colorToUse);
        setTheme('custom');
      } else {
        if (customColorValue) {
          setCustomColor(customColorValue);
        }
        setTheme('custom');
      }
    } else {
      const colors = themeColors[themeName as keyof typeof themeColors] || themeColors.indigo;

      // Update CSS custom properties
      document.documentElement.style.setProperty('--primary', colors.primary);
      document.documentElement.style.setProperty('--primary-hover', colors.primaryHover);

      // Update ring color for focus states
      document.documentElement.style.setProperty('--ring', colors.primary);

      // Light variants for background
      const match = colors.primary.match(/hsl\(([^,]+),\s*([^,]+),\s*([^)]+)\)/);
      if (match) {
        document.documentElement.style.setProperty('--primary-50', `hsl(${match[1]}, ${match[2]}, 95%)`);
        document.documentElement.style.setProperty('--primary-100', `hsl(${match[1]}, ${match[2]}, 90%)`);
      }

      setTheme(themeName);
    }
  };

  useEffect(() => {
    // Apply default theme on mount
    applyTheme(theme);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, applyTheme, customColor, setCustomColor }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}