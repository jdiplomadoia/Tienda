import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import {
  AppBar,
  Box,
  Container,
  CssBaseline,
  Tab,
  Tabs,
  ThemeProvider,
  Toolbar,
  Typography,
} from '@mui/material';
import {useState} from 'react';
import {VistaInventario} from './components/VistaInventario';
import {VistaMovimientos} from './components/VistaMovimientos';
import {VistaNuevoProducto} from './components/VistaNuevoProducto';
import {muiTheme, PALETA} from './theme';

type VistaActiva = 'inventario' | 'nuevo-producto' | 'movimientos';

export default function App() {
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('inventario');
  const [claveRecargaInventario, setClaveRecargaInventario] = useState<number>(0);

  const esSeccionInventario =
    vistaActiva === 'inventario' || vistaActiva === 'nuevo-producto';
  const tabActual = esSeccionInventario ? 'inventario' : 'movimientos';

  function volverAInventario(recargar: boolean) {
    if (recargar) {
      setClaveRecargaInventario((prev) => prev + 1);
    }
    setVistaActiva('inventario');
  }

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Box sx={{minHeight: '100vh', bgcolor: 'background.default'}}>
        <AppBar
          position="static"
          elevation={0}
          sx={{
            bgcolor: PALETA.charcoalBlue,
            borderBottom: `3px solid ${PALETA.carrotOrange}`,
          }}
        >
          <Container maxWidth={false} sx={{maxWidth: 1380}}>
            <Toolbar
              disableGutters
              sx={{
                minHeight: {xs: 64, sm: 70},
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2.5,
                    bgcolor: PALETA.carrotOrange,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: PALETA.graphite,
                    flexShrink: 0,
                  }}
                >
                  <StorefrontRoundedIcon sx={{fontSize: 22}} />
                </Box>
                <Typography
                  variant="h6"
                  component="h1"
                  sx={{
                    fontWeight: 700,
                    color: '#ffffff',
                    letterSpacing: '-0.02em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Tienda La Esquina
                </Typography>
              </Box>

              <Tabs
                value={tabActual}
                onChange={(_, nuevaVista: 'inventario' | 'movimientos') =>
                  setVistaActiva(nuevaVista)
                }
                aria-label="Menú principal"
                slotProps={{
                  indicator: {
                    sx: {
                      height: 3,
                      bgcolor: PALETA.carrotOrange,
                      borderRadius: '3px 3px 0 0',
                    },
                  },
                }}
                sx={{
                  minHeight: 52,
                  '& .MuiTab-root': {
                    minHeight: 52,
                    color: 'rgba(255, 255, 255, 0.78)',
                    fontWeight: 600,
                    fontSize: '0.925rem',
                    textTransform: 'none',
                    px: 2.25,
                    whiteSpace: 'nowrap',
                  },
                  '& .MuiTab-root.Mui-selected': {
                    color: '#ffffff',
                    fontWeight: 700,
                  },
                }}
              >
                <Tab label="Inventario" value="inventario" />
                <Tab label="Movimientos" value="movimientos" />
              </Tabs>
            </Toolbar>
          </Container>
        </AppBar>

        <Container
          component="main"
          maxWidth={false}
          sx={{maxWidth: 1380, py: {xs: 3, sm: 4}, px: {xs: 2, sm: 3}}}
        >
          {vistaActiva === 'inventario' ? (
            <VistaInventario
              key={claveRecargaInventario}
              onNuevoProducto={() => setVistaActiva('nuevo-producto')}
              onIrAMovimientos={() => setVistaActiva('movimientos')}
            />
          ) : vistaActiva === 'nuevo-producto' ? (
            <VistaNuevoProducto
              onCancelar={() => volverAInventario(false)}
              onGuardado={() => volverAInventario(true)}
            />
          ) : (
            <VistaMovimientos
              onMovimientoRegistrado={() =>
                setClaveRecargaInventario((prev) => prev + 1)
              }
            />
          )}
        </Container>
      </Box>
    </ThemeProvider>
  );
}
