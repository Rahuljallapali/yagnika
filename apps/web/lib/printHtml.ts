'use client';

/**
 * Opens a standalone HTML document (receipt-style report) and the browser's print dialog, where
 * "Save as PDF" makes the PDF. Falls back to a hidden iframe when pop-ups are blocked.
 */
export function printHtml(html: string): void {
  const w = window.open('', '_blank', 'width=820,height=900');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    // give fonts/SVG a moment to lay out before opening the print (Save as PDF) dialog
    window.setTimeout(() => w.print(), 350);
    return;
  }
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    window.setTimeout(() => frame.remove(), 1000);
  };
  document.body.appendChild(frame);
}
