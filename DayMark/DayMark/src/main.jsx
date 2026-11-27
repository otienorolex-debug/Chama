import { StrictMode, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import './index.css'
import App from './App.jsx'

export function Main() {
  const [darkmode, setDarkMode] = useState(false)
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: darkmode ? 'dark' : 'light',
          primary: { main: '#4f46e5' },
          background: { default: darkmode ? '#121212' : '#f5f6fa' },
        },
        shape: { borderRadius: 12 },
        typography: {
          fontFamily: 'Inter, Roboto, "Helvetica Neue", Arial, sans-serif',
        },
      }),
    [darkmode],
  )

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <App darkmode={darkmode} setDarkMode={setDarkMode} />
    </ThemeProvider>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Main />
  </StrictMode>,
)
