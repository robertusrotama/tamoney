"use client";

import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// The player and the animation load after first paint (ssr off), so the loading screen itself stays tiny; the box keeps its size meanwhile.
const Lottie = dynamic(() => import("lottie-react").then((m) => m.LottieLight), { ssr: false });

/** The piggy bank (Lottie), looping, still under Reduce Motion: coins spilling out while loading, dancing when something was saved. */
export function PiggyLoader({ size = 176, animation = "coins" }: { size?: number; animation?: "coins" | "dancing" }) {
  const [data, setData] = useState<object>();
  const still = useReducedMotion();
  useEffect(() => {
    let live = true;
    (animation === "coins" ? import("./piggy-coins.json") : import("./piggy-dancing.json")).then((m) => live && setData(m.default));
    return () => {
      live = false;
    };
  }, [animation]);
  return (
    <div aria-hidden style={{ width: size, height: size }}>
      {data && <Lottie src={data} loop autoplay={!still} style={{ width: size, height: size }} />}
    </div>
  );
}
