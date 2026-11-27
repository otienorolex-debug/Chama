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
          label: "Members",
          value: String(memberCount),
          note: "In your savings group",
          Icon: GroupsOutlinedIcon,
        },
        {
          label: "Confirmed contributions",
          value: formatAmount(confirmedTotal),
          note: "KES collected this cycle",
          Icon: PaidOutlinedIcon,
        },
        {
          label: "Still to collect",
          value: formatAmount(owedTotal),
          note:
            owedTotal > 0
              ? "KES outstanding this cycle"
              : "KES 0 remaining this cycle",
          Icon: PendingActionsOutlinedIcon,
        },
      ]
    : [
        {
          label: "Paid this cycle",
          value: formatAmount(myPaid),
          note:
            myPaid >= contributionAmount
              ? "Contribution confirmed"
              : "Your payment this cycle",
          Icon: PaidOutlinedIcon,
        },
        {
          label: "Contribution due",
          value: formatAmount(contributionAmount),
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
            minHeight: 120,
            borderRadius: "6px",
            borderColor: "divider",
            boxShadow: "none",
          }}
        >
          <CardContent sx={{ p: "18px !important" }}>
            <Stack direction="row" alignItems="center" spacing={0.75}>
              <Typography color="text.secondary" sx={{ fontSize: 14 }}>
                {label}
              </Typography>
              <Icon sx={{ fontSize: 16, color: "primary.main" }} />
            </Stack>
            <Typography
              sx={{
                mt: 1.1,
                color:
                  label === "Confirmed contributions"
                    ? "success.main"
                    : "text.primary",
                fontSize: { xs: 26, sm: 30 },
                fontWeight: 700,
                letterSpacing: "-0.5px",
                lineHeight: 1.15,
              }}
            >
              {value}
            </Typography>
            <Typography sx={{ color: "text.secondary", fontSize: 11, mt: 0.6 }}>
              {note}
            </Typography>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
