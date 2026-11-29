import { FC } from "react";
import type { Editor } from "@tiptap/react";
import { ActionIcon, Tooltip } from "@mantine/core";
import { IconEraser, IconPaint } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { useFormatPainter } from "../use-format-painter";
import classes from "../fixed-toolbar.module.css";

interface Props {
  editor: Editor | null;
}

export const FormattingActionsGroup: FC<Props> = ({ editor }) => {
  const { t } = useTranslation();
  const { isPainting, toggle, cancel } = useFormatPainter(editor);

  return (
    <ActionIcon.Group>
      <Tooltip label={t("Format painter")} withArrow>
        <ActionIcon
          variant="subtle"
          color="dark"
          size="md"
          aria-label={t("Format painter")}
          aria-pressed={isPainting}
          className={clsx({ [classes.active]: isPainting })}
          onClick={toggle}
        >
          <IconPaint size={16} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("Clear formatting")} withArrow>
        <ActionIcon
          variant="subtle"
          color="dark"
          size="md"
          aria-label={t("Clear formatting")}
          onClick={() => {
            cancel();
            editor?.chain().focus().unsetAllMarks().run();
          }}
        >
          <IconEraser size={16} />
        </ActionIcon>
      </Tooltip>
    </ActionIcon.Group>
  );
};
