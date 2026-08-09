import { createTheme } from '@mui/material/styles'
import type {} from '@mui/x-data-grid/themeAugmentation'

// MUI theme mapped from DESIGN.md — CampusKit (BISU Institutional palette).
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
        primary: { main: '#7f1d1d', light: '#b45252', dark: '#5b1212', contrastText: '#ffffff' },
        secondary: { main: '#1e3a5f' },
        error: { main: '#dc2626', dark: '#b91c1c' },
        warning: { main: '#d97706', dark: '#a16207' },
        success: { main: '#16a34a', dark: '#0f8838' },
        info: { main: '#2563eb' },
        background: { default: '#f8fafc', paper: '#ffffff' },
        text: { primary: '#1e293b', secondary: '#475569', disabled: '#94a3b8' },
        divider: '#e2e8f0',
      },
    },
    dark: {
      palette: {
        mode: 'dark',
        primary: { main: '#c14848', light: '#d97a7a', dark: '#7f1d1d', contrastText: '#0f172a' },
        secondary: { main: '#5b8bc4' },
        error: { main: '#ffb0a8' },
        warning: { main: '#ffd36b' },
        success: { main: '#83e6a8' },
        info: { main: '#7db3ff' },
        background: { default: '#0f172a', paper: '#1e293b' },
        text: { primary: '#e2e8f0', secondary: '#cbd5e1', disabled: '#94a3b8' },
        divider: '#263449',
      },
    },
  },
  shape: {
    borderRadius: 6,
  },
  typography: {
    fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
    MuiDataGrid: {
      styleOverrides: {
        root: {
          border: '1px solid var(--mui-palette-divider)',
          borderRadius: 8,
          fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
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
            backgroundColor: 'rgba(127, 29, 29, 0.04)',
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
