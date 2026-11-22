import { Button } from "@mui/material";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";

const ToggleButton = ({ darkMode, onToggle }) => {
  return (
    <Button
      type="button"
      variant="outlined"
      onClick={onToggle}
      aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
      startIcon={darkMode ? <LightModeIcon /> : <DarkModeIcon />}
      sx={{ position: "fixed", top: 16, right: 16, zIndex: 1300 }}
    >
      {darkMode ? "Light Mode" : "Dark Mode"}
    </Button>
  );
};

export default ToggleButton;
