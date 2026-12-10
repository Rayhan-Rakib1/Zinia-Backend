import { Document, Types } from "mongoose";

export type LandingPageStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
export type LandingDeliveryChargeType = "FIXED" | "FREE";

export interface ILandingPageOffer {
  _id?: Types.ObjectId;
  product: Types.ObjectId;
  variant?: Types.ObjectId | null;
  title?: string | null;
  subtitle?: string | null;
  badge?: string | null;
  quantity: number;
  unit_price?: number | null;
  compare_at_price?: number | null;
  is_default: boolean;
  sort_order: number;
}

export interface ILandingPage extends Document {
  title: string;
  slug: string;
  status: LandingPageStatus;
  hero_title: string;
  hero_subtitle?: string | null;
  offer_badge?: string | null;
  description?: string | null;
  cta_label: string;
  video_url?: string | null;
  proof_image_url?: string | null;
  guarantee_text?: string | null;
  benefits: string[];
  warnings: string[];
  offers: ILandingPageOffer[];
  delivery_charge_type: LandingDeliveryChargeType;
  delivery_charge: number;
  starts_at?: Date | null;
  ends_at?: Date | null;
  max_orders_per_session: number;
  min_submit_interval_seconds: number;
  created_by?: Types.ObjectId | null;
  created_at: Date;
  updated_at: Date;
}

export interface ILandingPageSubmission extends Document {
  landing_page: Types.ObjectId;
  offer_id?: Types.ObjectId | null;
  order?: Types.ObjectId | null;
  session_id: string;
  phone_hash: string;
  ip_hash?: string | null;
  user_agent?: string | null;
  created_at: Date;
}
