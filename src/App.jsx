import { useState } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { createTheme, CssBaseline, ThemeProvider } from "@mui/material";
import { AuthProvider } from "./Context/AuthContext";
import { useAuth } from "./Context/useAuth";
import Login from "./Pages/Login";
import Signup from "./Pages/Singup";
import ToggleButton from "./utils/ToggleButton";
import Dashboard from "./DashBaord/Dashboard";

function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function AppRoutes({ darkMode, onToggleTheme }) {
  const location = useLocation();

  return (
    <>
      {location.pathname !== "/dashboard" && (
        <ToggleButton darkMode={darkMode} onToggle={onToggleTheme} />
      )}
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard darkMode={darkMode} onToggleTheme={onToggleTheme} />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const theme = createTheme({
    palette: {
      mode: darkMode ? "dark" : "light",
      primary: { main: "#2679d2" },
      secondary: { main: "#32813c" },
      success: { main: "#32813c" },
      background: {
        default: darkMode ? "#171b22" : "#f7f8fa",
        paper: darkMode ? "#222832" : "#ffffff",
      },
      text: darkMode
        ? { primary: "#f3f4f6", secondary: "#b1bac6" }
        : { primary: "#15191f", secondary: "#5c6572" },
    },
    typography: {
      fontFamily: '"Arial", "Segoe UI", sans-serif',
    },
    shape: { borderRadius: 6 },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 6, fontWeight: 700 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: 6 },
        },
      },
    },
  });

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <Router>
          <AppRoutes
            darkMode={darkMode}
            onToggleTheme={() => setDarkMode((currentMode) => !currentMode)}
          />
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
