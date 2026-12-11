import { useEffect } from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';

const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const PDF_EXT = '.pdf';

function getFileExtension(name = '') {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export default function DocumentPreviewModal({ doc, onClose }) {
  useEffect(() => {
    if (!doc) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const filename = doc.filename || 'Document';
  const ext = getFileExtension(filename) || getFileExtension(doc.storageKey || '');
  const isImage = IMAGE_EXTS.includes(ext);
  const isPdf = ext === PDF_EXT;
  const downloadUrl = doc.downloadUrl || doc.url?.replace(/([&?])inline=true\b/, '$1inline=false');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${filename}`}
      className="fixed inset-0 z-[1050] flex items-center justify-center p-3 sm:p-6 bg-[#112238]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86vh] rounded-2xl bg-white border border-slate-200 shadow-2xl flex flex-col overflow-hidden animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#112238] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 text-[#C59B4E] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{filename}</p>
              {doc.subtitle && (
                <p className="text-[11px] text-slate-300 truncate">{doc.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {downloadUrl && (
              <a
                href={downloadUrl}
                download={filename}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Tab</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex-1 bg-slate-100 flex items-center justify-center overflow-auto">
          {isPdf ? (
            <iframe
              src={doc.url}
              title={filename}
              className="w-full h-full border-0 bg-white"
            />
          ) : isImage ? (
            <div className="p-6 flex items-center justify-center w-full h-full overflow-auto">
              <img
                src={doc.url}
                alt={filename}
                className="max-w-full max-h-full object-contain rounded-lg shadow-md bg-white"
              />
            </div>
          ) : (
            <div className="max-w-md mx-auto p-8 text-center rounded-xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="w-12 h-12 mx-auto rounded-xl bg-slate-100 text-[#112238] flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-lg font-semibold text-[#0B1320]">
                  In-browser preview unavailable
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {filename} ({ext || 'archive'}) cannot be rendered inline by your browser. Download the file directly to inspect it.
                </p>
              </div>
              {downloadUrl && (
                <a
                  href={downloadUrl}
                  download={filename}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#112238] hover:bg-[#1B3352] text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download {filename}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
