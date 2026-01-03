import { useRef } from "react";

export function Home() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  return (
    <iframe
      ref={iframeRef}
      src="/form-proxy/6917837/personal-painting-form"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        border: "none",
        margin: 0,
        padding: 0,
      }}
      title="Price Estimation Form"
    />
  );
}
