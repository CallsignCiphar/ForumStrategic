import {z} from "zod";
/** Bound every shared listing to the row counts exposed by its controls. */
export const TablePageSize=z.coerce.number().int().refine(v=>[25,50,100].includes(v),"Choose 25, 50 or 100 rows.").default(25);

export const LIST_EXPORT_ROW_LIMIT=5000;
