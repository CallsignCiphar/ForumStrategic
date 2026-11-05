import {z} from 'zod';
export const HardDeletionInput=z.object({action:z.literal('hard_delete'),version:z.number().int().positive(),confirmation:z.literal('DELETE'),reason:z.string().trim().min(10).max(2000)}).strict();
export type HardDeletionCommand=z.infer<typeof HardDeletionInput>;
