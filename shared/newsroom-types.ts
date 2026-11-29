export const NEWSROOM_TYPES=['Update','Press release','Event','Announcement'] as const;
export type NewsroomType=(typeof NEWSROOM_TYPES)[number];
