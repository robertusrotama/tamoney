"use client";

import { useT } from "@/components/I18n";
import { IconButton } from "./Button";
import { Icon } from "./Icon";
import { Popover } from "./Popover";

/** Every name here is a key of the icon pack in Icon.tsx (what the database stores in `icon`). */
export const ICON_CHOICES = [
  "restaurant", "local_cafe", "shopping_cart", "shopping_bag", "checkroom", "home", "directions_car", "flight",
  "bolt", "phone_iphone", "laptop_mac", "movie", "sports_esports", "subscriptions", "celebration", "redeem",
  "volunteer_activism", "favorite", "health_and_safety", "medical_services", "fitness_center", "spa", "school", "pets",
  "child_care", "group", "payments", "account_balance", "account_balance_wallet", "credit_card", "receipt_long", "savings",
  "trending_up", "target", "auto_awesome", "key", "calendar_month", "category", "more_horiz",
];

/** A round icon button that opens a grid of the icon pack. */
export function IconPicker({ value, onChange, label }: { value: string; onChange: (icon: string) => void; label: string }) {
  const t = useT();
  return (
    <Popover variant="pill" width={272} ariaLabel={`${label}: ${t("pilih ikon")}`} label={<Icon name={value} className="text-[20px] text-primary" />}>
      {(close) => (
        <div className="grid max-h-64 grid-cols-6 gap-1 overflow-y-auto p-1">
          {ICON_CHOICES.map((i) => (
            <IconButton
              key={i}
              aria-label={i}
              tone={i === value ? "primary" : "muted"}
              className={i === value ? "bg-primary-container" : ""}
              onClick={() => {
                onChange(i);
                close();
              }}
            >
              <Icon name={i} className="text-[20px]" />
            </IconButton>
          ))}
        </div>
      )}
    </Popover>
  );
}
