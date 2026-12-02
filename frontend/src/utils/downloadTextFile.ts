/** Saves `content` as `<fileName>.<fileExtension>`. */
export function downloadTextFile(content: string, fileName: string, fileExtension: string) {
    const blob = new Blob([content], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.download = `${fileName}.${fileExtension}`;
    link.click();
    window.URL.revokeObjectURL(link.href);
}
