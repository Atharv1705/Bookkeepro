export const escapeHtml = (unsafe) =>
  String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export function formatChatMessage(text, { externalLinks = false } = {}) {
  if (!text) return '';
  const safeText = escapeHtml(text);
  const linkAttrs = externalLinks ? ' target="_blank" rel="noopener noreferrer"' : '';
  return safeText
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/\*(.*?)\*/g, '<i>$1</i>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, url) => {
      const decodedUrl = url
        .replace(/&#039;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&');
      if (decodedUrl.toLowerCase().trim().startsWith('javascript:')) {
        return escapeHtml(match);
      }
      return `<a href="${url}"${linkAttrs} class="text-[#0D7A63] underline font-medium">${label}</a>`;
    })
    .replace(/\n/g, '<br/>');
}
