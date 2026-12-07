import Link from "next/link";
import { VP_COLOR_MAP, type VpSourceKey } from "@/lib/hex-utils";

export interface HexRecordItem {
  value: number | string;
  label: string;
  player: string;
  href: string;
  colorKey: VpSourceKey | "neutral";
}

export function HexRecordRow({ items }: { items: HexRecordItem[] }) {
  if (items.length === 0) return null;

  return (
    <div
      className="overflow-x-auto pb-4"
      tabIndex={0}
      role="region"
      aria-label="Hall of records"
    >
      <div className="flex min-w-[1000px] pb-1 pt-1 pl-1">
        {items.map((item) => (
          <div key={`${item.label}-${item.player}`} className="hexrec-slot">
            <Link
              href={item.href}
              className="hexrec-link"
              style={{ backgroundColor: VP_COLOR_MAP[item.colorKey] }}
            >
              <span className="num text-[48px] leading-none">{item.value}</span>
              <span className="mt-0.5 text-base leading-tight">{item.label}</span>
              <strong className="mt-0.5 max-w-[140px] truncate text-base font-semibold">
                {item.player}
              </strong>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
