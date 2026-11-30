"use client";

import Image from "next/image";
import { useState } from "react";

/** 이미지 최적화를 허용한 호스트(next.config.ts images.remotePatterns 와 같게). 그 밖의 호스트는 원본 <img>(lazy) */
const OPTIMIZED_HOSTS = ["kopis.or.kr", "www.kopis.or.kr", "culture.seoul.go.kr"];
const canOptimize = (src: string) => {
  try {
    const h = new URL(src).hostname;
    return OPTIMIZED_HOSTS.includes(h) || h.endsWith(".ksponco.or.kr");
  } catch {
    return false;
  }
};

/**
 * 작은 썸네일(공연 포스터·전시 이미지). 외부 원본(최대 1MB 넘는 PNG)을 48~150px 로 쓰므로
 * 허용한 호스트는 Next 이미지 최적화(크기 축소·WebP)로 받고, 실패하면 원본 <img> 로 되돌린다.
 */
export function Thumb({ src, width, height, className = "", alt = "", sizes }: { src: string; width: number; height: number; className?: string; alt?: string; sizes?: string }) {
  const [plain, setPlain] = useState(!canOptimize(src));
  const [failed, setFailed] = useState(false);
  // 원본도 못 불러오면 빈 회색 상자 대신 자리를 접는다(D-076 H4·E16) — 모든 썸네일에 같은 규칙
  if (failed) return null;
  if (plain)
    // eslint-disable-next-line @next/next/no-img-element -- 최적화 허용 목록 밖의 호스트 또는 최적화 실패 시 원본
    return <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className={className} onError={() => setFailed(true)} />;
  return <Image src={src} alt={alt} width={width} height={height} sizes={sizes ?? `${width}px`} quality={70} loading="lazy" className={className} onError={() => setPlain(true)} />;
}
