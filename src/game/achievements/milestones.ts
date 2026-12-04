/** One landmark achievement to represent each decade, plus the 2046 finale. */
export const MILESTONES: Record<string, string> = {
    higgs: '2010s',
    chatgpt: '2020s',
    'quantum-advantage': '2030s',
    'water-energy': '2040s',
    'another-dimension': '2046',
};

export const milestoneLabel = (id: string) => MILESTONES[id];
export const isMilestone = (id: string) => Boolean(MILESTONES[id]);
