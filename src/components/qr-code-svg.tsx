"use client";

import { useEffect, useState } from "react";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeSvg({ value, size = 160, label = "Scannable QR Pass" }: QrCodeSvgProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // Dynamically import qrcode only when an unlocked pass actually renders (-26.4 KB raw on initial /verify load)
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(value, {
          width: size * 2,
          margin: 2,
          errorCorrectionLevel: "M",
          color: {
            dark: "#0B0D12",
            light: "#FFFFFF",
          },
        })
      )
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border border-hairline bg-white font-data text-[10px] text-ink-muted"
      >
        QR...
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-hairline bg-white p-2">
      <img
        src={dataUrl}
        alt={label}
        width={size}
        height={size}
        className="block rounded-md"
      />
    </div>
  );
}
