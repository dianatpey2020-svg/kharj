export const saveFile = (name, data, type) => shareFiles([new File([data], name, { type })]);
export async function shareFiles(files, title) {
  if (navigator.canShare?.({ files })) {
    try { await navigator.share(title ? { files, title } : { files }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  for (const file of files) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return true;
}
