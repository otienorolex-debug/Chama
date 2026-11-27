import { Button, ButtonGroup } from '@mui/material'

const ToggleButton = ({ darkmode, setDarkMode }) => {
  return (
    <ButtonGroup size="small" aria-label="Color theme">
      <Button
        aria-pressed={!darkmode}
        variant={!darkmode ? 'contained' : 'outlined'}
        onClick={() => setDarkMode(false)}
      >
        Light
      </Button>
      <Button
        aria-pressed={darkmode}
        variant={darkmode ? 'contained' : 'outlined'}
        onClick={() => setDarkMode(true)}
      >
        Dark
      </Button>
    </ButtonGroup>
  )
}

export default ToggleButton;