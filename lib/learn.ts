export const LESSON_CATEGORIES = ["Technique", "Strategy", "Footwork & fitness", "Mindset", "Rules & basics"];

export type Lesson = {
  id: string; title: string; category: string; level: string | null; summary: string | null; body: string | null;
  video_url: string | null; file_path: string | null; file_name: string | null; members_only: boolean; published: boolean; sort: number; created_at: string;
};

/** YouTube links become an embeddable URL; other links are shown as a button. */
export function youtubeEmbed(url: string | null) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  return m ? `https://www.youtube-nocookie.com/embed/${m[1]}` : null;
}

/** Shown while no lessons have been added yet */
export const COMING_SOON = [
  { title: "Forehand: grip, swing and follow-through", category: "Technique" },
  { title: "Backhand: one hand or two?", category: "Technique" },
  { title: "Serve basics: toss, trophy pose, contact", category: "Technique" },
  { title: "Volley and net play", category: "Technique" },
  { title: "Footwork: split step and recovery", category: "Footwork & fitness" },
  { title: "Singles strategy: build the point", category: "Strategy" },
  { title: "Doubles positioning", category: "Strategy" },
  { title: "Scoring and court rules", category: "Rules & basics" },
];
