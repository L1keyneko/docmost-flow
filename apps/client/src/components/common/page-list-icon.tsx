import { PageIcon } from "@/features/page/components/page-icon";

type Props = {
  icon?: string | null;
  isBase?: boolean;
  size?: number;
};

export function PageListIcon({ icon, isBase, size = 18 }: Props) {
  return <PageIcon icon={icon} isBase={isBase} size={size} />;
}
