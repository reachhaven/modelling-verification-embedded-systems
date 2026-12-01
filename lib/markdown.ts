/** Text for one cell of a Markdown table: a pipe would end the cell and a line break the row. */
export function tableCell(value: string): string {
  return value.replaceAll("|", "\\|").replace(/\r\n|\r|\n/g, " ");
}
