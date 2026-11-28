export type NavigationTab = 'home' | 'sign-to-text' | 'text-to-sign' | 'about';

export interface SupportedLanguage {
  id: string;
  name: string;
  nativeName: string;
  code: string;
  status: 'active' | 'planned';
  description: string;
}

export type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported' | 'error';

export interface RoadmapMilestone {
  step: number;
  title: string;
  description: string;
  status: 'completed' | 'in-progress' | 'planned';
  targetTech: string;
}
