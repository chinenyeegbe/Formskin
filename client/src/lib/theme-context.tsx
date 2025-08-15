import { createContext, useContext, useEffect, useState } from 'react';

interface ThemeContextType {
  theme: string;
  setTheme: (theme: string) => void;
  applyTheme: (themeName: string) => void;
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

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState('indigo');

  const applyTheme = (themeName: string) => {
    const colors = themeColors[themeName as keyof typeof themeColors] || themeColors.indigo;
    
    // Update CSS custom properties
    document.documentElement.style.setProperty('--primary', colors.primary);
    document.documentElement.style.setProperty('--primary-hover', colors.primaryHover);
    
    // Update ring color for focus states
    document.documentElement.style.setProperty('--ring', colors.primary);
    
    setTheme(themeName);
  };

  useEffect(() => {
    // Apply default theme on mount
    applyTheme(theme);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, applyTheme }}>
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