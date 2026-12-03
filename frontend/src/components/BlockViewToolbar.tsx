import DensityLargeIcon from "@mui/icons-material/DensityLarge";
import DensityMediumIcon from "@mui/icons-material/DensityMedium";
import DensitySmallIcon from "@mui/icons-material/DensitySmall";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import {
  Button,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
} from "@mui/material";
import type { GridDensity } from "@mui/x-data-grid";
import { useState } from "react";

import { TextSizeSelector } from "./GridSettingsToolbar";

const DENSITIES = [
  { value: "compact", label: "Compact", Icon: DensitySmallIcon },
  { value: "standard", label: "Standard", Icon: DensityMediumIcon },
  { value: "comfortable", label: "Comfortable", Icon: DensityLargeIcon },
] as const;

type Props = {
  density: GridDensity;
  onDensityChange: (density: GridDensity) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  canExpand: boolean;
  canCollapse: boolean;
  onExport: () => void;
  exportDisabled: boolean;
};

// The display settings above a list of project blocks. Text size needs a TextSizeContext around it.
export default function BlockViewToolbar({
  density,
  onDensityChange,
  onExpandAll,
  onCollapseAll,
  canExpand,
  canCollapse,
  onExport,
  exportDisabled,
}: Props) {
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  const current = DENSITIES.find((item) => item.value === density);
  const CurrentIcon = current?.Icon ?? DensityMediumIcon;
  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      flexWrap="wrap"
      alignItems="center"
      sx={{ mb: 2 }}
    >
      <Button size="small" onClick={onExpandAll} disabled={!canExpand}>
        Expand all
      </Button>
      <Button size="small" onClick={onCollapseAll} disabled={!canCollapse}>
        Collapse all
      </Button>
      <Button
        size="small"
        startIcon={<CurrentIcon />}
        aria-haspopup="menu"
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Density
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        MenuListProps={{ "aria-label": "Density of the tables" }}
      >
        {DENSITIES.map(({ value, label, Icon }) => (
          <MenuItem
            key={value}
            selected={value === density}
            onClick={() => {
              onDensityChange(value);
              setAnchor(null);
            }}
          >
            <ListItemIcon>
              <Icon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
      <TextSizeSelector />
      <Button
        size="small"
        startIcon={<FileDownloadOutlinedIcon />}
        disabled={exportDisabled}
        onClick={onExport}
      >
        Export
      </Button>
    </Stack>
  );
}
