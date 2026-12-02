import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActionIcon,
  Button,
  Center,
  CloseButton,
  Group,
  Loader,
  Modal,
  Tabs,
  Text,
  TextInput,
  Title,
  UnstyledButton,
} from "@mantine/core";
import {
  IconChevronRight,
  IconPencil,
  IconSearch,
  IconTemplate,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import useUserRole from "@/hooks/use-user-role";
import { userAtom } from "@/features/user/atoms/current-user-atom";
import { useGetSpacesQuery } from "@/features/space/queries/space-query";
import { PageIcon } from "@/features/page/components/page-icon";
import { useDragScroll } from "@/features/page/components/document-icon-picker/use-drag-scroll";
import { SpaceRole } from "@/lib/types.ts";
import {
  customTemplateKeys,
  useCustomTemplateDetailQuery,
  useCustomTemplateListQuery,
} from "../queries/custom-template-queries";
import type { CustomTemplate } from "../types/custom-template.types";
import ReadonlyTemplateEditor from "./readonly-template-editor";
import classes from "./template-picker-modal.module.css";

type PickerSection = "workspace" | "space" | "all";
type CategoryKey = "all" | "workspace" | `space:${string}`;

export interface TemplatePickerModalProps {
  opened: boolean;
  onClose: () => void;
  /** Current space context used for the space templates tab and scoped search. */
  initialSpaceId?: string | null;
  /** Optional template pre-selected on open (e.g. when previewing from the templates library). */
  initialTemplateId?: string | null;
  /** Initial tab override when opening the modal. */
  initialSection?: PickerSection;
  /**
   * When opened from the templates library page, displays all template categories
   * (All templates, Global templates, and every accessible space) in a draggable horizontal bar.
   */
  libraryMode?: boolean;
  /** Invoked with the selected template detail. When provided, shows the primary Use button. */
  onUse?: (
    template: CustomTemplate,
  ) => boolean | void | Promise<boolean | void>;
  /** Optional delete callback shown in preview mode when the user has management rights. */
  onDelete?: (template: CustomTemplate) => void;
  actionLabel?: string;
}

export default function TemplatePickerModal({
  opened,
  onClose,
  initialSpaceId,
  initialTemplateId,
  initialSection,
  libraryMode = false,
  onUse,
  onDelete,
  actionLabel,
}: TemplatePickerModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAdmin: isWorkspaceAdmin } = useUserRole();
  const user = useAtomValue(userAtom);
  const { data: spacesData } = useGetSpacesQuery({ limit: 100 });
  const dragScroll = useDragScroll();
  const tabTrackRef = useRef<HTMLDivElement | null>(null);
  const [canScrollTabsRight, setCanScrollTabsRight] = useState(false);

  const normalizedSpaceId = initialSpaceId || undefined;
  const resolveDefaultSection = (): PickerSection => {
    if (initialSection) {
      if (initialSection === "space" && !normalizedSpaceId) {
        return libraryMode ? "all" : "workspace";
      }
      return initialSection;
    }
    if (libraryMode) return "all";
    return normalizedSpaceId ? "space" : "workspace";
  };

  const resolveDefaultCategory = (): CategoryKey => {
    const resolved = resolveDefaultSection();
    if (resolved === "space" && normalizedSpaceId) {
      return `space:${normalizedSpaceId}`;
    }
    if (resolved === "all") {
      return "all";
    }
    return "workspace";
  };

  const [section, setSection] = useState<PickerSection>(resolveDefaultSection);
  const [libraryCategory, setLibraryCategory] = useState<CategoryKey>(
    resolveDefaultCategory,
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    initialTemplateId ?? null,
  );
  const [searchInput, setSearchInput] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [applying, setApplying] = useState(false);

  const isSearching = submittedQuery.length > 0;
  const spaces = spacesData?.items ?? [];
  const currentSpace = useMemo(
    () => spaces.find((s) => s.id === normalizedSpaceId),
    [spaces, normalizedSpaceId],
  );
  const spaceRoleMap = useMemo(
    () => new Map(spaces.map((s) => [s.id, s.membership?.role])),
    [spaces],
  );

  const libraryCategories = useMemo<Array<{ key: CategoryKey; label: string }>>(
    () => [
      { key: "all", label: t("All templates") },
      { key: "workspace", label: t("Workspace templates") },
      ...spaces.map((space) => ({
        key: `space:${space.id}` as CategoryKey,
        label: space.name,
      })),
    ],
    [spaces, t],
  );

  const updateTabOverflow = useCallback(() => {
    const el = tabTrackRef.current;
    if (!el) {
      setCanScrollTabsRight(false);
      return;
    }
    setCanScrollTabsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  }, []);

  useEffect(() => {
    if (!opened || !libraryMode || isSearching) return;
    const el = tabTrackRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(updateTabOverflow);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateTabOverflow)
        : null;
    resizeObserver?.observe(el);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [opened, libraryMode, isSearching, libraryCategories.length, updateTabOverflow]);

  useEffect(() => {
    if (!opened || !libraryMode || isSearching) return;
    const el = tabTrackRef.current;
    if (!el) return;
    const activeNode = el.querySelector<HTMLElement>('[data-active="true"]');
    activeNode?.scrollIntoView({ inline: "nearest", block: "nearest" });
    updateTabOverflow();
  }, [opened, libraryMode, isSearching, libraryCategory, updateTabOverflow]);

  const queryFilter = useMemo(() => {
    if (isSearching) {
      return {
        scope: "all" as const,
        spaceId: libraryMode ? undefined : normalizedSpaceId,
        query: submittedQuery,
      };
    }
    if (libraryMode) {
      if (libraryCategory === "all") {
        return { scope: "all" as const };
      }
      if (libraryCategory === "workspace") {
        return { scope: "workspace" as const };
      }
      return {
        scope: "space" as const,
        spaceId: libraryCategory.slice("space:".length),
      };
    }
    if (section === "space" && normalizedSpaceId) {
      return { scope: "space" as const, spaceId: normalizedSpaceId };
    }
    if (section === "all") {
      return { scope: "all" as const };
    }
    return { scope: "workspace" as const };
  }, [
    isSearching,
    submittedQuery,
    libraryMode,
    libraryCategory,
    section,
    normalizedSpaceId,
  ]);

  const {
    data: listData,
    isPending: listPending,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCustomTemplateListQuery(queryFilter, { enabled: opened });

  const items = useMemo(
    () => listData?.pages.flatMap((page) => page.items) ?? [],
    [listData],
  );

  const {
    data: selectedDetail,
    isPending: detailPending,
    isError: detailError,
  } = useCustomTemplateDetailQuery(opened ? selectedId : null);

  useEffect(() => {
    if (!opened) return;
    setSelectedId(initialTemplateId ?? null);
    setSearchInput("");
    setSubmittedQuery("");
    setApplying(false);
    setSection(resolveDefaultSection());
    setLibraryCategory(resolveDefaultCategory());
    void queryClient.invalidateQueries({
      queryKey: customTemplateKeys.lists(),
      refetchType: "all",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    opened,
    normalizedSpaceId,
    initialTemplateId,
    initialSection,
    libraryMode,
    queryClient,
  ]);

  const canManageTemplate = (template: CustomTemplate): boolean => {
    if (template.spaceId) {
      const role = spaceRoleMap.get(template.spaceId);
      return role === SpaceRole.ADMIN || role === SpaceRole.WRITER;
    }
    return isWorkspaceAdmin || template.creatorId === user?.id;
  };

  const handleClose = () => {
    if (applying) return;
    onClose();
  };

  const handleSearchKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setSubmittedQuery("");
      return;
    }
    setSubmittedQuery(trimmed);
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    if (value.trim() === "" && submittedQuery) {
      setSubmittedQuery("");
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSubmittedQuery("");
  };

  const handleEditSelected = () => {
    if (!selectedDetail) return;
    const targetId = selectedDetail.id;
    onClose();
    navigate(`/templates/${targetId}`);
  };

  const handleDeleteSelected = () => {
    if (!selectedDetail || !onDelete) return;
    const target = selectedDetail;
    onClose();
    onDelete(target);
  };

  const handleUseSelected = async () => {
    if (!selectedDetail || !onUse || applying) return;
    setApplying(true);
    try {
      const result = await onUse(selectedDetail);
      if (result !== false) {
        onClose();
      }
    } finally {
      setApplying(false);
    }
  };

  const spaceTabLabel = currentSpace?.name || t("Space templates");

  const canManageSelected =
    Boolean(selectedId) &&
    Boolean(selectedDetail) &&
    !detailPending &&
    canManageTemplate(selectedDetail!);

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      size={1320}
      xOffset="4vw"
      centered
      padding={0}
      withCloseButton={false}
      aria-label={t("Templates")}
      classNames={{
        content: classes.modalContent,
        body: classes.modalBody,
      }}
    >
      <div className={classes.layout}>
          {/* Left: template detail preview (majority width) */}
          <div className={classes.detailPane}>
            {!selectedId ? (
              <div className={classes.emptyDetail}>
                <div className={classes.emptyIconWrap}>
                  <IconTemplate size={44} stroke={1.4} />
                </div>
                <Text size="sm" c="dimmed">
                  {t("Select a template to preview")}
                </Text>
              </div>
            ) : (
              <>
                <div className={classes.detailTopBar}>
                  {canManageSelected && (
                    <Button
                      variant="subtle"
                      color="gray"
                      size="xs"
                      leftSection={<IconPencil size={15} />}
                      onClick={handleEditSelected}
                    >
                      {t("Edit")}
                    </Button>
                  )}
                  {canManageSelected && onDelete && (
                    <Button
                      variant="subtle"
                      color="red"
                      size="xs"
                      leftSection={<IconTrash size={15} />}
                      onClick={handleDeleteSelected}
                    >
                      {t("Delete")}
                    </Button>
                  )}
                </div>

                <div className={classes.detailBody}>
                  {detailPending ? (
                    <Center h={280}>
                      <Loader size="sm" />
                    </Center>
                  ) : detailError || !selectedDetail ? (
                    <Center h={280}>
                      <Text size="sm" c="dimmed">
                        {t("Failed to load template")}
                      </Text>
                    </Center>
                  ) : (
                    <>
                      <div className={classes.detailTitleRow}>
                        <PageIcon icon={selectedDetail.icon} size={28} />
                        <Title order={2} size="1.85rem" lh={1.25}>
                          {selectedDetail.title || t("Untitled")}
                        </Title>
                      </div>
                      <ReadonlyTemplateEditor template={selectedDetail} />
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right: darker selection sidebar, equal height */}
          <div className={classes.sidebarPane}>
            <div className={classes.sidebarHeader}>
              <Group gap={8} wrap="nowrap">
                <IconTemplate
                  size={18}
                  stroke={1.8}
                  color="var(--mantine-color-blue-6)"
                />
                <Text fw={600} size="sm">
                  {t("Templates")}
                </Text>
              </Group>
              <CloseButton
                size="sm"
                onClick={handleClose}
                aria-label={t("Close")}
                disabled={applying}
              />
            </div>

            <div className={classes.searchSection}>
              <TextInput
                size="xs"
                classNames={{ input: classes.searchInput }}
                value={searchInput}
                onChange={(e) => handleSearchInputChange(e.currentTarget.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t("Search templates...")}
                leftSection={<IconSearch size={14} />}
                rightSection={
                  searchInput ? (
                    <ActionIcon
                      size="xs"
                      variant="subtle"
                      color="gray"
                      aria-label={t("Clear")}
                      onClick={handleClearSearch}
                    >
                      <IconX size={12} />
                    </ActionIcon>
                  ) : null
                }
              />
            </div>

            {!isSearching && (
              <div className={classes.tabBar}>
                {libraryMode ? (
                  <div className={classes.tabScrollWrap}>
                    <div
                      ref={tabTrackRef}
                      className={classes.tabScrollTrack}
                      onScroll={updateTabOverflow}
                      {...dragScroll}
                    >
                      {libraryCategories.map((category) => {
                        const isActive = libraryCategory === category.key;
                        return (
                          <button
                            key={category.key}
                            type="button"
                            data-active={isActive || undefined}
                            className={clsx(
                              classes.tabStripItem,
                              isActive && classes.tabStripItemActive,
                            )}
                            onClick={() => setLibraryCategory(category.key)}
                          >
                            {category.label}
                          </button>
                        );
                      })}
                    </div>

                    {canScrollTabsRight && (
                      <div className={classes.tabOverflowRight}>
                        <UnstyledButton
                          className={classes.tabOverflowBtn}
                          aria-label={t("Next")}
                          onClick={() => {
                            tabTrackRef.current?.scrollBy({
                              left: 120,
                              behavior: "smooth",
                            });
                          }}
                        >
                          <IconChevronRight size={14} stroke={2} />
                        </UnstyledButton>
                      </div>
                    )}
                  </div>
                ) : (
                  <Tabs
                    color="blue"
                    value={section}
                    onChange={(value) => {
                      if (value) setSection(value as PickerSection);
                    }}
                  >
                    <Tabs.List className={classes.tabList}>
                      <Tabs.Tab value="workspace" className={classes.tabButton}>
                        <Text size="xs" fw={500} truncate="end">
                          {t("Workspace templates")}
                        </Text>
                      </Tabs.Tab>
                      {normalizedSpaceId ? (
                        <Tabs.Tab value="space" className={classes.tabButton}>
                          <Text size="xs" fw={500} truncate="end">
                            {spaceTabLabel}
                          </Text>
                        </Tabs.Tab>
                      ) : (
                        <Tabs.Tab value="all" className={classes.tabButton}>
                          <Text size="xs" fw={500} truncate="end">
                            {t("All templates")}
                          </Text>
                        </Tabs.Tab>
                      )}
                    </Tabs.List>
                  </Tabs>
                )}
              </div>
            )}

            <div className={classes.listBody}>
              {listPending ? (
                <Center h={180}>
                  <Loader size="xs" />
                </Center>
              ) : items.length === 0 ? (
                <Center h={180} px="sm">
                  <Text size="xs" c="dimmed" ta="center">
                    {isSearching
                      ? t("No matching templates")
                      : t("No templates found")}
                  </Text>
                </Center>
              ) : (
                <>
                  {items.map((item) => {
                    const active = selectedId === item.id;
                    return (
                      <UnstyledButton
                        key={item.id}
                        className={clsx(
                          classes.templateItem,
                          active && classes.templateItemActive,
                        )}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <PageIcon icon={item.icon} size={17} />
                        <Text size="sm" fw={active ? 500 : 400} lineClamp={1}>
                          {item.title || t("Untitled")}
                        </Text>
                      </UnstyledButton>
                    );
                  })}

                  {hasNextPage && (
                    <div style={{ padding: "6px 12px" }}>
                      <Button
                        variant="subtle"
                        size="xs"
                        fullWidth
                        loading={isFetchingNextPage}
                        onClick={() => fetchNextPage()}
                      >
                        {t("Load more")}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>

            {onUse && (
              <div className={classes.sidebarFooter}>
                <Button
                  fullWidth
                  variant="filled"
                  color="blue"
                  loading={applying}
                  disabled={!selectedDetail || detailPending}
                  onClick={handleUseSelected}
                >
                  {actionLabel ?? t("Use template")}
                </Button>
              </div>
            )}
          </div>
        </div>
    </Modal>
  );
}
