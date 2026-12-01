/** Small responsive candidates for photographs recovered in the article archive. */
export const topicCoverWidths = [320, 384, 640, 768];

export function topicCoverWidth(value: string | null) {
  const width = Number(value);
  return String(width) === value && topicCoverWidths.includes(width) ? width : null;
}
