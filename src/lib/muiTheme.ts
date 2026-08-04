import { createTheme } from '@mui/material/styles'
import type {} from '@mui/x-data-grid/themeAugmentation'

// MUI theme mapped from DESIGN.md — Warm Editorial (Ember Studio palette).
// Only used by complex MUI components (DataGrid, DatePicker); everything
// else in the app stays on the existing Tailwind design system.
const theme = createTheme({
  cssVariables: {
    colorSchemeSelector: 'class',
  },
  colorSchemes: {
    light: {
      palette: {
        mode: 'light',
        primary: { main: '#c2410c', light: '#d97757', dark: '#9a3412', contrastText: '#fafaf9' },
        secondary: { main: '#78716c' },
        error: { main: '#dc2626', dark: '#b91c1c' },
        warning: { main: '#d97706', dark: '#b45309' },
        success: { main: '#16a34a', dark: '#0f8838' },
        info: { main: '#3898ec' },
        background: { default: '#fafaf9', paper: '#f5f5f4' },
        text: { primary: '#292524', secondary: '#57534e', disabled: '#78716c' },
        divider: '#ecebe9',
      },
    },
    dark: {
      palette: {
        mode: 'dark',
        primary: { main: '#d97757', light: '#f0a17e', dark: '#c2410c', contrastText: '#141312' },
        secondary: { main: '#8a8880' },
        error: { main: '#ffb0a8' },
        warning: { main: '#ffd36b' },
        success: { main: '#83e6a8' },
        info: { main: '#3898ec' },
        background: { default: '#1c1917', paper: '#292524' },
        text: { primary: '#c5c3bb', secondary: '#a8a29e', disabled: '#8a8880' },
        divider: '#32312e',
      },
    },
  },
  shape: {
    borderRadius: 8,
  },
  typography: {
    fontFamily: '"Source Sans 3", system-ui, -apple-system, sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 12 },
      },
    },
    MuiDataGrid: {
      styleOverrides: {
        root: {
          border: '1px solid var(--mui-palette-divider)',
          borderRadius: 12,
          fontFamily: '"Source Sans 3", system-ui, -apple-system, sans-serif',
          fontSize: '0.8125rem',
        },
        columnHeaders: {
          textTransform: 'uppercase',
          fontSize: '0.7rem',
          fontWeight: 600,
          letterSpacing: '0.04em',
        },
        row: {
          '&:hover': {
            backgroundColor: 'rgba(194, 65, 12, 0.04)',
          },
        },
      },
    },
    MuiButtonBase: {
      defaultProps: {
        disableRipple: true,
      },
    },
  },
})

export default theme
