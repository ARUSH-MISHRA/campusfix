import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)

/** Chart colours that work on each theme (SVG charts can't read CSS variables reliably). */
const CHART = {
  dark: { grid: '#1e2b4e', axis: '#8b9aba', tooltipBg: '#0b1328', tooltipBorder: '#1e2b4e', text: '#e4eaf5' },
  light: { grid: '#e2e8f0', axis: '#62718c', tooltipBg: '#ffffff', tooltipBorder: '#dfe5ef', text: '#0f172a' },
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('cf_theme') || 'dark')

  useEffect(() => {
    document.documentElement.className = theme
    localStorage.setItem('cf_theme', theme)
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return (
    <ThemeContext.Provider value={{ theme, toggle, chart: CHART[theme] }}>
      {children}
    </ThemeContext.Provider>
  )
}

export const useTheme = () => useContext(ThemeContext)
