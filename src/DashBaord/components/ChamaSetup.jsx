import { useState } from "react";
import {
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

export default function ChamaSetup({ onCreate }) {
  const [saving, setSaving] = useState(false);
  const [group, setGroup] = useState({
    name: "",
    amount: "",
    frequency: "Weekly",
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onCreate({ ...group, amount: Number(group.amount) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper
      component="form"
      onSubmit={handleSubmit}
      variant="outlined"
      sx={{ maxWidth: 560, mx: "auto", p: { xs: 3, md: 4 } }}
    >
      <Typography variant="h5" fontWeight={700} gutterBottom>
        Set up your chama!
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Add your group details to start tracking payments.
      </Typography>
      <Stack spacing={2}>
        <TextField
          label="Chama name"
          value={group.name}
          onChange={(event) => setGroup({ ...group, name: event.target.value })}
          required
        />
        <TextField
          label="Contribution amount"
          type="number"
          value={group.amount}
          onChange={(event) =>
            setGroup({ ...group, amount: event.target.value })
          }
          slotProps={{ htmlInput: { min: 1, step: "any" } }}
          required
        />
        <TextField
          select
          label="Frequency"
          value={group.frequency}
          onChange={(event) =>
            setGroup({ ...group, frequency: event.target.value })
          }
        >
          {["Daily", "Weekly", "Biweekly", "Monthly", "Yearly"].map(
            (frequency) => (
              <MenuItem key={frequency} value={frequency}>
                {frequency}
              </MenuItem>
            ),
          )}
        </TextField>
        <Button type="submit" variant="contained" disabled={saving}>
          {saving ? "Creating..." : "Create chama"}
        </Button>
      </Stack>
    </Paper>
  );
}
