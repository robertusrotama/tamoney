import { Bone, LoadingLabel } from "@/components/ui/Skeleton";

/** Investasi (same frame as Dompet): the list card and button on the left, the open item on the right, in the layout's grid (nav and profile stay). */
export default function Loading() {
  return (
    <>
      <LoadingLabel />
      <Bone className="h-[440px] rounded-[24px] md:col-start-1 md:row-start-2 md:h-auto md:min-h-0" />
      <Bone className="hidden h-14 rounded-full md:col-start-1 md:row-start-3 md:block" />
      <Bone className="h-[560px] rounded-[24px] md:col-start-2 md:row-span-3 md:row-start-1 md:h-auto" />
    </>
  );
}
