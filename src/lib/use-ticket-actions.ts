import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import type { Sale } from "./artisan-data";
import { shortFolio, ticketMessage } from "./ticket-format";

export type TicketFeedback = "shared" | "downloaded" | "copied" | null;

/**
 * Acciones del ticket (mandar por WhatsApp, guardar imagen, copiar texto).
 * `ref` apunta al TicketCard que se convierte en imagen.
 */
export function useTicketActions(sale: Sale | undefined, businessName: string) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<"share" | "download" | null>(null);
  const [feedback, setFeedback] = useState<TicketFeedback>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2400);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  useEffect(() => setFeedback(null), [sale?.id]);

  const fileName = sale ? `ticket-${shortFolio(sale.id)}.png` : "ticket.png";
  const message = sale ? ticketMessage(sale, businessName) : "";

  const renderImage = async () => {
    if (!ref.current) return null;
    const dataUrl = await toPng(ref.current, { pixelRatio: 2, cacheBust: true });
    const blob = await (await fetch(dataUrl)).blob();
    return { dataUrl, file: new File([blob], fileName, { type: "image/png" }) };
  };

  const download = (dataUrl: string) => {
    const link = document.createElement("a");
    link.download = fileName;
    link.href = dataUrl;
    link.click();
  };

  const sendWhatsApp = async () => {
    setBusy("share");
    try {
      const image = await renderImage();
      if (!image) return;
      if (navigator.canShare?.({ files: [image.file] })) {
        await navigator.share({ files: [image.file], text: message });
        setFeedback("shared");
      } else {
        download(image.dataUrl);
        window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener");
        setFeedback("downloaded");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) console.error(error);
    } finally {
      setBusy(null);
    }
  };

  const saveImage = async () => {
    setBusy("download");
    try {
      const image = await renderImage();
      if (image) {
        download(image.dataUrl);
        setFeedback("downloaded");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setBusy(null);
    }
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setFeedback("copied");
    } catch (error) {
      console.error(error);
    }
  };

  return { ref, busy, feedback, sendWhatsApp, saveImage, copyText };
}
