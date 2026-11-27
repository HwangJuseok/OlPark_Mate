import { createAdapter } from "../adapter";
import type { EcoPhoto } from "../types";

/**
 * 생태공원 갤러리(비정형데이터, 2026-07-13 제공 사진 233장) — data/raw/eco-gallery 의 zip 원본(git 제외)
 * scripts/process-eco-gallery.ts → data/processed/ecoPhotos.json + public/gallery/*.webp (최대 1200px·200KB 이하)
 * 출처 배지: "한국체육산업개발 생태공원 갤러리(비정형데이터)"
 */
export const ecoPhotos = createAdapter<never, EcoPhoto>({ key: "ecoPhotos", ttl: 86400 });
