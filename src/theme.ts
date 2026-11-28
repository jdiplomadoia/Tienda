import {createTheme} from '@mui/material/styles';

export const PALETA = {
  carrotOrange: '#f18f01',
  pacificCyan: '#048ba8',
  charcoalBlue: '#2e4057',
  yellowGreen: '#99c24d',
  graphite: '#2f2d2e',
  canvas: '#f4f7fa',
  surface: '#ffffff',
  surfaceSoft: '#eef4f7',
  border: '#d6e0ea',
} as const;

export const muiTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: PALETA.pacificCyan,
      dark: '#036f87',
      light: '#35a7c0',
      contrastText: '#ffffff',
    },
    secondary: {
      main: PALETA.carrotOrange,
      dark: '#d47c00',
      light: '#f7ab3b',
      contrastText: PALETA.graphite,
    },
    success: {
      main: PALETA.yellowGreen,
      dark: '#7ca336',
      light: '#b4d478',
      contrastText: PALETA.graphite,
    },
    warning: {
      main: PALETA.carrotOrange,
      dark: '#c97400',
      light: '#fff4e0',
      contrastText: PALETA.graphite,
    },
    info: {
      main: PALETA.charcoalBlue,
      dark: '#202d3e',
      light: '#475e7b',
      contrastText: '#ffffff',
    },
    error: {
      main: '#c62828',
      light: '#fdecea',
      contrastText: '#ffffff',
    },
    background: {
      default: PALETA.canvas,
      paper: PALETA.surface,
    },
    text: {
      primary: PALETA.graphite,
      secondary: PALETA.charcoalBlue,
    },
    divider: PALETA.border,
  },
  shape: {
    borderRadius: 12,
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    h1: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      letterSpacing: '-0.025em',
    },
    h2: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      color: PALETA.charcoalBlue,
    },
    h3: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      color: PALETA.charcoalBlue,
    },
    h4: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      letterSpacing: '-0.02em',
      color: PALETA.charcoalBlue,
    },
    h5: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
      letterSpacing: '-0.015em',
      color: PALETA.charcoalBlue,
    },
    h6: {
      fontFamily: '"Outfit", "Plus Jakarta Sans", sans-serif',
      fontWeight: 700,
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: PALETA.canvas,
          color: PALETA.graphite,
          WebkitFontSmoothing: 'antialiased',
        },
        '*:focus-visible': {
          outline: `2px solid ${PALETA.pacificCyan}`,
          outlineOffset: '2px',
        },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
            scrollBehavior: 'auto !important',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          boxShadow: 'none',
          whiteSpace: 'nowrap',
          transition:
            'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), background-color 160ms ease, border-color 160ms ease',
          '&:hover': {
            boxShadow: 'none',
          },
          '&:active': {
            transform: 'scale(0.985)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: `1px solid ${PALETA.border}`,
          boxShadow: '0 6px 24px rgba(46, 64, 87, 0.06)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          backgroundColor: '#ffffff',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: PALETA.border,
          },
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: PALETA.charcoalBlue,
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: PALETA.pacificCyan,
            borderWidth: 2,
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          backgroundColor: PALETA.surfaceSoft,
          color: PALETA.charcoalBlue,
          fontWeight: 700,
          fontSize: '0.75rem',
          borderBottom: `1px solid ${PALETA.border}`,
        },
        body: {
          borderBottom: '1px solid #eaf0f5',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 600,
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          height: 6,
          backgroundColor: '#e6edf3',
        },
        bar: {
          borderRadius: 999,
        },
      },
    },
  },
});
