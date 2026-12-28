export interface Screening {
  overall_score: number;
  feedback: string;
  strengths: string[];
  missing_keywords: string[];
  red_flags: string[];
  experience: string;
  to_confirm: string[];
  simulation: { section: string; ats: string; hiring_manager: string; rewrite: string }[];
  revised_resume: string;
}

export interface Draft {
  reasons: string[];
  resume: string;
  to_confirm: string[];
}
