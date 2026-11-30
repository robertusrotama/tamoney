"use client";

import { usePathname } from "next/navigation";
import { isFramed } from "@/components/shell/active";
import { Bone, LoadingLabel } from "@/components/ui/Skeleton";

/** Riwayat: only the containers the page brings (the nav and profile live in the layout and stay), at their final size so nothing jumps on load. */
export default function Loading() {
  if (!isFramed(usePathname()))
    return (
      <div className="space-y-4">
        <LoadingLabel />
        <Bone className="h-24 rounded-[24px]" />
        <Bone className="h-[420px] rounded-[24px]" />
      </div>
    );
  return (
    <>
      <LoadingLabel />
      <Bone className="h-[440px] rounded-[24px] md:col-start-1 md:row-start-2 md:h-auto md:min-h-0" />
      <Bone className="hidden h-14 rounded-full md:col-start-1 md:row-start-3 md:block" />
      <div className="flex min-w-0 flex-col gap-4 md:col-start-2 md:row-span-3 md:row-start-1 md:min-h-0">
        <Bone className="hidden h-[218px] shrink-0 rounded-[24px] md:block" />
        <Bone className="h-[520px] rounded-[24px] md:h-auto md:min-h-0 md:flex-1" />
      </div>
    </>
  );
}
