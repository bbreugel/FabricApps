/**
 * Browser-safe contracts shared by the data registration package and frontend.
 *
 * Keep each record shape aligned with its decorated runtime entity in
 * `@rayfin-app/data`. This package must stay isomorphic, so do not import the
 * decorated classes here.
 */
export interface ShoeDesignRecord {
  id: string;
  name: string;
  story?: string | null;
  image_path: string;
  owner_id: string;
  createdAt: Date;
}

export interface ShoeRatingRecord {
  id: string;
  design_id: string;
  rating: number;
  owner_id: string;
  updatedAt: Date;
}

export interface DesignSurveyRecord {
  id: string;
  main_color: string;
  color_combo: string;
  shoe_style: string;
  data_influence: number;
  detail_patterns: boolean;
  detail_ai: boolean;
  detail_bridge: boolean;
  detail_community: boolean;
  detail_message: boolean;
  favorite_shoe: string;
  owner_id: string;
  updatedAt: Date;
}

export type UniversalAppSchema = {
  ShoeDesign: ShoeDesignRecord;
  ShoeRating: ShoeRatingRecord;
  DesignSurvey: DesignSurveyRecord;
};
