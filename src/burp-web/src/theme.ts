/**
 * Tema: deschis / întunecat / cât zice telefonul.
 *
 * Aplicația se folosește seara, la petrecere, deci varianta întunecată nu e un moft —
 * un ecran alb la 2 noaptea în mână doare. Implicit urmăm setarea sistemului, dar alegerea
 * explicită se ține minte, pentru că „e întuneric în cameră” nu apare în setările telefonului.
 */
export type Theme = 'light' | 'dark' | 'system'

const KEY = 'burp.theme'

export function loadTheme(): Theme {
  try {
    const raw = localStorage.getItem(KEY)
    return raw === 'light' || raw === 'dark' ? raw : 'system'
  } catch {
    return 'system'
  }
}

/** Pune (sau scoate) data-theme pe <html>; CSS-ul face restul. */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', theme)

  try { localStorage.setItem(KEY, theme) } catch { /* mod privat, mergem mai departe */ }
}

/** Ordinea de comutare din buton: sistem → deschis → întunecat → sistem. */
export function nextTheme(current: Theme): Theme {
  return current === 'system' ? 'light' : current === 'light' ? 'dark' : 'system'
}

export const THEME_ICON: Record<Theme, string> = {
  system: '🌗',
  light: '☀️',
  dark: '🌙',
}

export const THEME_LABEL: Record<Theme, string> = {
  system: 'Temă: ca telefonul',
  light: 'Temă: deschisă',
  dark: 'Temă: întunecată',
}
