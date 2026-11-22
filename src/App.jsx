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
      primary: { main: "#206a65" },
      secondary: { main: "#ef6e50" },
      background: {
        default: darkMode ? "#142022" : "#f5f8f7",
        paper: darkMode ? "#1b2b2e" : "#ffffff",
      },
    },
    typography: {
      fontFamily: '"Inter", "Segoe UI", Arial, sans-serif',
    },
    shape: { borderRadius: 10 },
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
