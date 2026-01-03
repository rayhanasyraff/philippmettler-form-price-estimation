import { useRef } from "react";

export function FormEmbed() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const handleIframeLoad = () => {
    console.log("✅ Form iframe loaded");
  };

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
      <iframe
        ref={iframeRef}
        src="/form-proxy/6917837/personal-painting-form"
        width="100%"
        height="1200"
        style={{ border: "none", display: "block" }}
        title="Price Estimation Form"
        onLoad={handleIframeLoad}
      />
    </div>
  );
}
