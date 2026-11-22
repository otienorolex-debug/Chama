import { Box, Card, CardContent, Stack, Typography } from "@mui/material";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import PaidOutlinedIcon from "@mui/icons-material/PaidOutlined";
import PendingActionsOutlinedIcon from "@mui/icons-material/PendingActionsOutlined";
import { formatAmount } from "../formatAmount";

export default function SummaryCards({
  isAdmin,
  memberCount,
  confirmedTotal,
  owedTotal,
  myPaid,
  contributionAmount,
}) {
  const cards = isAdmin
    ? [
        {
          label: "Total members",
          value: String(memberCount).padStart(2, "0"),
          note: "Building a little more, together",
          Icon: GroupsOutlinedIcon,
        },
        {
          label: "Confirmed contributions",
          value: `KES ${formatAmount(confirmedTotal)}`,
          note: `${memberCount} group members in this cycle`,
          Icon: PaidOutlinedIcon,
        },
        {
          label: "Still to collect",
          value: `KES ${formatAmount(owedTotal)}`,
          note:
            owedTotal > 0
              ? "Outstanding this cycle"
              : "All contributions received",
          Icon: PendingActionsOutlinedIcon,
        },
      ]
    : [
        {
          label: "Paid this cycle",
          value: `KES ${formatAmount(myPaid)}`,
          note:
            myPaid >= contributionAmount
              ? "Contribution confirmed"
              : "Your payment this cycle",
          Icon: PaidOutlinedIcon,
        },
        {
          label: "Contribution due",
          value: `KES ${formatAmount(contributionAmount)}`,
          note: "Your expected contribution",
          Icon: PendingActionsOutlinedIcon,
        },
        {
          label: "Status",
          value: myPaid >= contributionAmount ? "Paid" : "Due",
          note: "Current cycle status",
          Icon: GroupsOutlinedIcon,
        },
      ];

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
        gap: 2,
      }}
    >
      {cards.map(({ label, value, note, Icon }) => (
        <Card
          key={label}
          variant="outlined"
          sx={{
            minHeight: 146,
            borderRadius: "11px",
            borderColor: "divider",
            boxShadow: "0 2px 7px rgba(27, 58, 60, 0.025)",
          }}
        >
          <CardContent sx={{ p: "18px !important" }}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography color="text.secondary" sx={{ fontSize: 12 }}>
                {label}
              </Typography>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "9px",
                  bgcolor: label === "Still to collect" ? "#fff0ea" : "#edf5ef",
                  color: label === "Still to collect" ? "#ed855d" : "#548675",
                }}
              >
                <Icon sx={{ fontSize: 20 }} />
              </Box>
            </Stack>
            <Typography
              sx={{
                mt: 1.2,
                color: "text.primary",
                fontSize: { xs: 24, sm: 26 },
                fontWeight: 760,
                letterSpacing: "-0.7px",
                lineHeight: 1.15,
              }}
            >
              {value}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.6}
              sx={{ mt: 1.4 }}
            >
              <Box
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  bgcolor: "#77a38b",
                }}
              />
              <Typography sx={{ color: "text.secondary", fontSize: 10 }}>
                {note}
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
