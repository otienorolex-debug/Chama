import { useState } from "react";
import {
  Box,
  Button,
  Avatar,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { formatAmount } from "../formatAmount";

export default function MembersPanel({
  members,
  contributionAmount,
  paidByMember,
  onAddMember,
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [member, setMember] = useState({ name: "", email: "" });

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (await onAddMember(member)) {
        setMember({ name: "", email: "" });
        setOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper
      variant="outlined"
      sx={{ p: 2.5, borderColor: "divider", borderRadius: "6px" }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography sx={{ fontSize: 16, fontWeight: 750 }}>
            Members
          </Typography>
          <Typography sx={{ mt: 0.3, fontSize: 11, color: "text.secondary" }}>
            {members.length} in your savings group
          </Typography>
        </Box>
        <Button
          onClick={() => setOpen(!open)}
          variant="outlined"
          size="small"
          sx={{ borderColor: "divider", fontSize: 11 }}
        >
          {open ? "Cancel" : "Add member"}
        </Button>
      </Stack>

      {open && (
        <Stack
          component="form"
          onSubmit={handleSubmit}
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ mb: 2 }}
        >
          <TextField
            label="Name"
            size="small"
            value={member.name}
            onChange={(event) =>
              setMember({ ...member, name: event.target.value })
            }
            required
            fullWidth
          />
          <TextField
            label="Email"
            type="email"
            size="small"
            value={member.email}
            onChange={(event) =>
              setMember({ ...member, email: event.target.value })
            }
            required
            fullWidth
          />
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </Stack>
      )}

      {members.length ? (
        <Stack
          divider={<Box sx={{ borderBottom: 1, borderColor: "divider" }} />}
        >
          {members.map((item) => {
            const paid = paidByMember[item.id] || 0;
            return (
              <Stack
                key={item.id}
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={1}
                sx={{ py: 1.4 }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={1.2}
                  sx={{ minWidth: 0 }}
                >
                  <Avatar
                    sx={{
                      width: 34,
                      height: 34,
                      bgcolor: "success.light",
                      color: "success.dark",
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {(item.name || "M").slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography fontWeight={650} noWrap sx={{ fontSize: 12 }}>
                      {item.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {item.email}
                    </Typography>
                  </Box>
                </Stack>
                <Box sx={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  <Typography sx={{ fontSize: 11, fontWeight: 650 }}>
                    KES {formatAmount(paid)}
                  </Typography>
                  <Typography sx={{ fontSize: 10, color: "text.secondary" }}>
                    Due KES{" "}
                    {formatAmount(Math.max(0, contributionAmount - paid))}
                  </Typography>
                </Box>
              </Stack>
            );
          })}
        </Stack>
      ) : (
        <Typography color="text.secondary">
          No members yet. Add your first member.
        </Typography>
      )}
    </Paper>
  );
}
