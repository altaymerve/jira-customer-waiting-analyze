"use client";

import { LazyMotion, domAnimation } from "motion/react";
import type { ReactNode } from "react";

/**
 * dev-starter bileşenleri (grafik, ölçer, ilerleme, düğme) `m.*` ile yazılmıştır ve kökte bir `LazyMotion` bekler.
 * Bu sağlayıcı olmadan animasyon hiç başlamaz: grafikler boş kalır. `domAnimation` yeterlidir; sürükleme
 * (`domMax`) isteyen bileşen kendi ağacında açar. Hareketi azaltan kullanıcıda bileşenler kendi başına animasyonu kapatır.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <LazyMotion features={domAnimation}>{children}</LazyMotion>;
}
