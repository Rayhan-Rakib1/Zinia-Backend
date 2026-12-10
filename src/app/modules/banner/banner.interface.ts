import { Document } from "mongoose";

export const BANNER_POSITIONS = ["hero_banner", "lookbook_image", "promotional_banner"] as const;
export const LEGACY_BANNER_POSITIONS = ["story_book", "promotion_banner"] as const;
export const ALL_BANNER_POSITIONS = [...BANNER_POSITIONS, ...LEGACY_BANNER_POSITIONS] as const;

export type BannerPosition = (typeof BANNER_POSITIONS)[number];
export type LegacyBannerPosition = (typeof LEGACY_BANNER_POSITIONS)[number];

export interface IBanner extends Document {
  title: string;
  image: string;
  image_desktop?: string;
  link?: string;
  position: BannerPosition;
  display_order: number;
  is_active: boolean;
  start_date?: Date | null;
  end_date?: Date | null;
  created_at: Date;
  updated_at: Date;
}
