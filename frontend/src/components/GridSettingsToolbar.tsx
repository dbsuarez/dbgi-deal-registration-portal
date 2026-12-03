import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import FormatSizeIcon from "@mui/icons-material/FormatSize";
import { Button, Menu, MenuItem } from "@mui/material";
import {
  GridToolbarColumnsButton,
  GridToolbarContainer,
  GridToolbarDensitySelector,
  GridToolbarExport,
} from "@mui/x-data-grid";
import { useContext, useState } from "react";

import { TEXT_SIZES, TextSizeContext } from "../gridSettings";

export function ExportUpIcon() {
  return <FileUploadOutlinedIcon fontSize="small" />;
}

// One button with a menu, placed next to the density selector.
export function TextSizeSelector() {
  const { textSize, setTextSize } = useContext(TextSizeContext);
  const [anchor, setAnchor] = useState<null | HTMLElement>(null);
  return (
    <>
      <Button
        size="small"
        variant="text"
        startIcon={<FormatSizeIcon />}
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        Text size
      </Button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        MenuListProps={{ "aria-label": "Text size of the table" }}
      >
        {TEXT_SIZES.map((size) => (
          <MenuItem
            key={size.key}
            selected={size.key === textSize}
            onClick={() => {
              setTextSize(size.key);
              setAnchor(null);
            }}
          >
            {size.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

// The table settings for a grid without filters: columns, density, text size and export.
export default function GridSettingsToolbar() {
  return (
    <GridToolbarContainer>
      <GridToolbarColumnsButton />
      <GridToolbarDensitySelector />
      <TextSizeSelector />
      <GridToolbarExport />
    </GridToolbarContainer>
  );
}
