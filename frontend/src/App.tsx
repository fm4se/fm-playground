import { useEffect, useMemo } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { Provider as JotaiProvider, useAtom, useAtomValue } from 'jotai';
import Nav from '@/components/Utils/Nav';
import Footer from '@/components/Utils/Footer';
import Playground from '@/components/Playground/Playground';
import Login from '@/components/Authentication/Login';
import ProtectedRoutes from '@/components/Authentication/ProtectedRoutes';
import Missing from '@/components/Utils/Missing';
import { editorThemeAtom, isDarkThemeAtom } from '@/atoms';

import { jotaiStore } from '@/atoms';
import '@/assets/style/index.css';
import '@/assets/style/App.css';

// Rendered inside the Jotai provider so the theme atom here is the same one every
// other component reads (otherwise App would use Jotai's default store instead).
const AppContent = () => {
    const [isDarkTheme, setIsDarkTheme] = useAtom(isDarkThemeAtom);
    const editorTheme = useAtomValue(editorThemeAtom);
    // MUI components (History drawer, menus, snackbars) use the app blue and follow light/dark mode.
    const muiTheme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode: isDarkTheme ? 'dark' : 'light',
                    primary: { main: '#3b71ca' },
                    // Always pass both values: an explicit `undefined` would replace MUI's defaults
                    // and crash every Paper-based component (menus, drawer, popovers).
                    background: isDarkTheme
                        ? { default: '#181818', paper: '#1e1e1e' }
                        : { default: '#ffffff', paper: '#ffffff' },
                },
                typography: { fontFamily: 'Roboto, system-ui, -apple-system, "Segoe UI", sans-serif' },
            }),
        [isDarkTheme]
    );

    useEffect(() => {
        const theme = isDarkTheme ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', theme);
        const themeColorMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
        if (themeColorMeta) {
            themeColorMeta.content = isDarkTheme ? '#181818' : '#ffffff';
        }
    }, [isDarkTheme]);

    return (
        <ThemeProvider theme={muiTheme}>
            <div className='App' data-theme={isDarkTheme ? 'dark' : 'light'}>
                <Nav isDarkTheme={isDarkTheme} setIsDarkTheme={setIsDarkTheme} />
                <Router>
                    <Routes>
                        <Route element={<ProtectedRoutes />}></Route>
                        <Route path='/' element={<Playground editorTheme={editorTheme} />} />
                        <Route path='/login' element={<Login />} />
                        <Route path='*' element={<Missing />} />
                    </Routes>
                </Router>
                <Footer />
            </div>
        </ThemeProvider>
    );
};

const App = () => (
    <AuthProvider>
        <JotaiProvider store={jotaiStore}>
            <AppContent />
        </JotaiProvider>
    </AuthProvider>
);

export default App;
